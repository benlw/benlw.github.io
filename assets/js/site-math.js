// Opt in on pages with mathematics. Include this after any script that builds the TOC.
(() => {
  window.MathJax = {
    tex: {
      inlineMath: [["\\(", "\\)"], ["$", "$"]],
      displayMath: [["\\[", "\\]"], ["$$", "$$"]],
      processEscapes: true,
      processEnvironments: true,
      tags: "ams",
    },
  };

  const engine = document.createElement("script");
  engine.id = "MathJax-script";
  engine.src = new URL("../vendor/mathjax-3.2.2/tex-mml-chtml.js", document.currentScript.src).href;
  document.head.append(engine);
})();
