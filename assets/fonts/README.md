# Homepage fonts

These files serve the homepage and the four section indexes. The archived
pages and individual notes use their own stylesheets.

- [Manrope v23, Latin](https://fonts.gstatic.com/s/manrope/v23/xn7gYHE41ni1AdIRggexSvfedN4.woff2)
  is the variable font previously served by Google Fonts.
- [Newsreader v26, Latin](https://fonts.gstatic.com/s/newsreader/v26/cY9AfjOCX1hbuyalUrK4397yjIJFJpc.woff2)
  is used only in bold headings. FontTools pinned `wght=700` and retained
  the optical size axis.
- `site-symbols.woff2` combines ten glyphs from
  [Font Awesome Free 6.5.2](https://github.com/FortAwesome/Font-Awesome/tree/6.5.2/webfonts).
  The subset is renamed Site Symbols. Netlify uses a CSS mask instead.

When adding an icon, check the code points in the root `styles.css`. A new
Font Awesome class alone will not add a glyph. The current FontTools subsets
are listed below; merge them in this order, retain the copyright records,
rename the merged family and export as WOFF2.

| Source | Unicode values (hex) |
| --- | --- |
| fa-brands-400 | F09B, F1D7, F2C6, F4F8 |
| fa-regular-400 | F249 |
| fa-solid-900 | F0C1, F144, F0E0, F4AD, F07C |
