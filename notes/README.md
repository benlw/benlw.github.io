# Notes & Logs Workflow

1. Add an HTML file under `notes/` (do not overwrite `index.html`).
2. Set page title in `<title>...</title>`.
3. Add date metadata in the head:
   - `<meta name="note-date" content="YYYY-MM-DD" />`
4. (Optional) Add tags/pin metadata for notes filtering:
   - `<meta name="note-tags" content="tag-a, tag-b" />`
   - `<meta name="note-pinned" content="1" />` (pin this note at top)
   - `<meta name="note-pin-order" content="1" />` (smaller number = higher priority)
5. Add canonical URL in the head:
   - `<link rel="canonical" href="https://5imcs.com/notes/<file-name>.html" />`
6. Run `node tools/build-site.mjs` from the repository root to validate the notes and regenerate the listings.
7. Push to `master`. Commit the generated files with the article for a single deployment, or let the workflow generate them. When Pages publishes from the root of `master`, the workflow explicitly requests a Pages build after pushing an index update.

After push, GitHub Actions will automatically refresh:
- `index.html` and `notes/index.html`
- `notes/notes-index.json`
- `notes/notes-index.js`
- `sitemap.xml`
- `robots.txt`

The build writes the date, title, and link directly into both pages. Search filters
the full list in `notes/index.html` without fetching the index. Individual articles
still use the index to suggest related notes.

Notes page UX notes:
- Search input supports URL sync via `?q=...`.
- Tags are used for filtering and related-note recommendation.

### Mathematical notation

For an article with equations, enable the two commented math includes in
`_template.html`. Keep the script after the reading map so that formulas in
section headings are also typeset in the table of contents. Prose-only notes
do not need either include.

Write inline mathematics as `\(L^2\)` and display equations as
`\[ ... \]`. Numbered equations can use `\begin{equation}`,
`\label{...}` and `\eqref{...}`, as on the 2024 research page. The shared
MathJax configuration also accepts the dollar delimiters used in older notes.
The engine and its fonts are served locally from `assets/vendor/mathjax-3.2.2/`.
No separate per-article configuration is required.
