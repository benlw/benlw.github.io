import { readFile, rename, writeFile } from "node:fs/promises";
import { dateAt, needsRefresh, snapshotFromResponse } from "./github-activity.mjs";

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required to refresh GitHub activity");

const now = new Date().toISOString();
const through = now.slice(0, 10);
const query = `query($from: DateTime!, $to: DateTime!) {
  user(login: "benlw") {
    login
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionLevel } } }
    }
  }
}`;
const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "benlw-homepage",
  },
  body: JSON.stringify({
    query,
    variables: { from: dateAt(through, -364) + "T00:00:00Z", to: now },
  }),
  signal: AbortSignal.timeout(30000),
});
if (!response.ok) throw new Error(`GitHub API returned HTTP ${response.status}`);
const next = snapshotFromResponse(await response.json(), through);
const file = "assets/data/github-activity.json";
const previous = JSON.parse(await readFile(file, "utf8"));
if (needsRefresh(previous, next)) {
  await writeFile(file + ".tmp", JSON.stringify(next, null, 2) + "\n");
  await rename(file + ".tmp", file);
  console.log(`Updated GitHub activity through ${through}.`);
} else {
  console.log("No changes to GitHub activity.");
}
