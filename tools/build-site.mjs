#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

for (const step of ["validate-notes", "build-notes-index", "build-pages", "build-sitemap"]) {
  const script = fileURLToPath(new URL(`./${step}.mjs`, import.meta.url));
  execFileSync(process.execPath, [script], { stdio: "inherit" });
}
