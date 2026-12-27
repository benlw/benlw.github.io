#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import data from "../assets/data/site-data.js";
import { renderActivity } from "./github-activity.mjs";

const activity = renderActivity(JSON.parse(await readFile("assets/data/github-activity.json", "utf8")));

// The notes index is already sorted by pin order, publication date and title.
const { items: notes } = JSON.parse(await readFile("notes/notes-index.json", "utf8"));
const updated = notes.reduce((date, note) => note.date > date ? note.date : date, data.editorialDate);
if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) throw new Error("Invalid site date");

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

const newTab = ' target="_blank" rel="noopener noreferrer"';
const external = /^(https?:|mailto:)/;

function link(href, base) {
  if (external.test(href)) return `href="${escapeHtml(href)}"${newTab}`;
  return `href="${escapeHtml(href.startsWith("#") ? href : base + href)}"`;
}

function navigation(page, base) {
  const links = [
    ["", "About", "about"],
    ["selected", "Selected Research", "selected-research"],
    ["ongoing", "Ongoing Research", "ongoing"],
    ["projects", "My Projects", "projects"],
    ["notes", "Notes & Logs", "notes"],
  ].map(([slug, label, id]) => {
    const href = base ? base + (slug ? slug + "/" : "") : "#" + id;
    const current = base && page === slug + "/index.html" ? ' aria-current="page"' : "";
    return `  <a href="${href}"${current}>${escapeHtml(base && !slug ? "Home" : label)}</a>`;
  });
  return ['<div class="nav-links">', ...links, "</div>"].join("\n");
}

function actions(items, base) {
  if (!items?.length) return "";
  const badges = items.map(({ label, href, icon }) => {
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    return `<a class="title-link title-link-${slug}" ${link(href, base)}><i class="${escapeHtml(icon)}" aria-hidden="true"></i> ${escapeHtml(label)}</a>`;
  });
  return `<span class="title-actions">${badges.join("")}</span>`;
}

// Reserve space for lazy-loaded figures using the WebP canvas or frame header.
function figureSize(path) {
  if (!path.endsWith(".webp")) return "";
  const bytes = readFileSync(path);
  let width, height;
  switch (bytes.toString("ascii", 12, 16)) {
    case "VP8 ":
      width = bytes.readUInt16LE(26) & 0x3fff;
      height = bytes.readUInt16LE(28) & 0x3fff;
      break;
    case "VP8L":
      width = (bytes.readUInt16LE(21) & 0x3fff) + 1;
      height = ((bytes.readUInt32LE(21) >>> 14) & 0x3fff) + 1;
      break;
    case "VP8X":
      width = bytes.readUIntLE(24, 3) + 1;
      height = bytes.readUIntLE(27, 3) + 1;
      break;
    default:
      return "";
  }
  return ` width="${width}" height="${height}"`;
}

function publication(item, base) {
  const image = escapeHtml(base + item.image);
  const authors = item.authors.map((author) => {
    const name = escapeHtml(typeof author === "string" ? author : author.name);
    return author.url ? `<a ${link(author.url, base)}>${name}</a>` : name;
  });
  return `<article class="research-card">
  <a class="research-media" href="${image}"${newTab} title="Open full-size figure in a new tab">
    <img src="${image}" alt="${escapeHtml(item.alt)}"${figureSize(item.image)} loading="lazy" />
  </a>
  <div class="research-content">
    <h3>${escapeHtml(item.title)} ${actions(item.actions, base)}</h3>
    <p class="research-meta">${authors.join(", ")}. <strong>${escapeHtml(item.venue)}</strong></p>
    <p class="research-summary">${escapeHtml(item.summary)}</p>
  </div>
</article>`;
}

function ongoing(item, base) {
  const id = item.id ? ` id="${escapeHtml(item.id)}"` : "";
  return `<li${id}><span class="outline-title">${escapeHtml(item.title)}</span>${actions(item.actions, base)} ${escapeHtml(item.summary)}</li>`;
}

function project(item, base) {
  const { link: main, subLinks } = item;
  let html = `<span class="outline-title">${escapeHtml(item.title)}</span> ${escapeHtml(item.description)}`;
  if (main) {
    const classes = main.className ? " " + escapeHtml(main.className) : "";
    const icon = main.icon ? `<i class="${escapeHtml(main.icon)}"></i> ` : "";
    html += ` <a class="project-link${classes}" ${link(main.href, base)}>${icon}${escapeHtml(main.label)}</a>${escapeHtml(item.suffix || "")}`;
  }
  if (subLinks?.length) {
    const links = subLinks.map((sub) =>
      `<a href="${escapeHtml(base + sub.href)}"${newTab}>${escapeHtml(sub.label)}</a>`
    );
    html += ` <span class="mini-links">${links.join("")}</span>`;
  }
  return `<li>${html}</li>`;
}

function note(item, base) {
  const tags = base && item.tags?.length ? ` data-tags="${escapeHtml(item.tags.join(" "))}"` : "";
  const pin = item.pinned ? '<span class="note-pin note-pin-inline" aria-label="Pinned note">Pinned</span>' : "";
  return `<li class="note-row"${tags}><span class="outline-date">${escapeHtml(item.date)}</span><a class="note-title" ${link(item.href, base)}>${escapeHtml(item.title)}</a>${pin}</li>`;
}

const sections = {
  selected: [data.selectedResearch, publication, 4],
  ongoing: [data.ongoingResearch, ongoing, 3],
  projects: [data.projectItems, project, 2],
  notes: [notes, note, 6],
};

// Replace only explicitly marked regions. Refuse missing or duplicated markers.
function insert(html, page, name, content) {
  const start = `<!-- build:${name} -->`;
  const end = `<!-- /build:${name} -->`;
  const i = html.indexOf(start);
  const j = html.indexOf(end);
  if (i < 0 || j < i || html.lastIndexOf(start) !== i || html.lastIndexOf(end) !== j) {
    throw new Error(`${page}: expected one pair of ${name} markers`);
  }
  const indent = html.slice(html.lastIndexOf("\n", i) + 1, i);
  if (indent.trim()) throw new Error(`${page}: ${start} must start a line`);
  const block = content.split("\n").map((line) => indent + line).join("\n");
  return html.slice(0, i + start.length) + "\n" + block + "\n" + indent + html.slice(j);
}

async function build(page, lists) {
  const base = page === "index.html" ? "" : "../";
  const original = await readFile(page, "utf8");
  let html = insert(original, page, "nav", navigation(page, base));
  if (lists.includes("projects")) html = insert(html, page, "activity", activity);
  if (!base) {
    // Only the root page can inline the stylesheet without rebasing asset URLs.
    const css = (await readFile("styles.css", "utf8")).trim();
    if (/<\/style/i.test(css)) throw new Error("Cannot inline a style end tag");
    html = insert(html, page, "styles", `<style>${css.replace(/\r?\n[ \t]*/g, " ")}</style>`);
    html = insert(html, page, "updated", `<time data-site-updated datetime="${updated}">${updated}</time>`);
  }
  for (const name of lists) {
    const [items, render, limit] = sections[name];
    const visible = base ? items : items.slice(0, limit);
    const content = visible.map((item) => render(item, base)).join("\n");
    const empty = name === "notes" ? '<li class="outline-empty">No notes available yet.</li>' : "";
    html = insert(html, page, name, content || empty);
  }
  if (html !== original) {
    await writeFile(page, html);
    console.log(`Updated ${page}`);
  }
}

await build("index.html", Object.keys(sections));
for (const name of Object.keys(sections)) await build(`${name}/index.html`, [name]);
for (const year of ["2024", "2025"]) {
  await build(`${year}/index.html`, []);
  await build(`${year}/404.html`, []);
}
