# benlw.github.io

This repository hosts a static academic homepage. It is used to present selected publications, ongoing research topics, software projects, and short technical notes.

The site consists of static HTML pages. A small Node.js script generates the navigation and lists before publication. Reading the homepage, browsing publications, and following links require no JavaScript.

## Scope

- Main homepage sections:
  - About
  - Selected Research
  - Ongoing Research
  - My Projects
  - Notes & Logs
- Section pages:
  - `selected/index.html`
  - `ongoing/index.html`
  - `projects/index.html`
  - `notes/index.html`
- Shared content/rendering:
  - `assets/data/site-data.js` (publications, current research, projects, and editorial date)
  - `tools/build-pages.mjs` (navigation, section lists, and homepage limits)

## Repository Layout (Brief)

```text
.
├── index.html
├── styles.css
├── site.js
├── assets/
│   ├── data/
│   │   └── site-data.js
│   ├── photo/
│   ├── research/
│   └── vendor/
├── selected/
├── ongoing/
├── projects/
├── notes/
│   ├── index.html
│   ├── notes-index.json
│   ├── _template.html
│   └── README.md
├── kids/
└── tools/
    ├── build-site.mjs
    ├── build-pages.mjs
    └── build-notes-index.mjs
```

## Editing the Site

Edit the biography in `index.html` and maintain the research and project lists in `assets/data/site-data.js`. The sections between paired `<!-- build:... -->` and `<!-- /build:... -->` comments are generated. Do not edit their contents by hand.

Edit shared styles in `styles.css`. The build embeds this stylesheet in the homepage to avoid a separate request before first paint. Section pages link to the same file.

From the repository root, run `node tools/build-site.mjs` (Node.js 20 or later, no package installation). This validates the notes and rebuilds the indexes, static pages, and sitemap. To refresh only research and project entries, `node tools/build-pages.mjs` is sufficient.

## Notes & Logs Workflow

1. Add a new HTML file under `notes/` (do not overwrite `notes/index.html`).
2. In the `<head>`, define:
   - `<title>Note Title</title>`
   - `<meta name="note-date" content="YYYY-MM-DD" />`
3. Run `node tools/build-site.mjs` to preview the new entry locally.
4. Commit the note to `master`. Including the generated files publishes the note and its listings together. Otherwise the workflow regenerates them after a relevant push. It also checks them every Monday at 03:30 Beijing time.

For branch publishing, the expected Pages source is **Deploy from a branch / master / (root)**. After a new index commit, the workflow checks this setting and requests a Pages build for the updated branch. It does not change repository settings. An unchanged index produces neither a bot commit nor a build request. Other Pages sources need their own deployment process.

The homepage displays the later of its editorial revision date and the latest indexed note's publication date. For a substantive revision, update `editorialDate` in `assets/data/site-data.js`. Visits and workflow runs do not advance this date.

## GitHub Activity

The homepage and Projects page share a 365-day contribution calendar. Both are
rendered from `assets/data/github-activity.json`. Its `through` field is the last
UTC date in the snapshot. Each digit in `levels` represents one day, oldest
first: 0 for no activity and 1 to 4 for GitHub's contribution quartiles.
The figure reports active days, not the number of commits.

**Update Site and GitHub Activity** checks GitHub's GraphQL API daily at 00:47 UTC
(08:47 Beijing time). To check on demand, select **Run workflow** on `master`.
The workflow uses the repository's built-in `GITHUB_TOKEN`. Neither a token nor
a network connection is required to build the site from the saved data.

The workflow publishes changes to activity levels and rolls the calendar forward
at the start of each UTC week. Empty days alone do not trigger a commit within
the week. A failed request or an incomplete calendar leaves the last successful
snapshot in place. Refreshing the calendar does not advance the editorial date.

## Local Preview

From the repository root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.
