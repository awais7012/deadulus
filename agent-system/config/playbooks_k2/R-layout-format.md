# R-layout-format: layout, CSS, and how to answer
R-L1  index.css starts with:
      *, *::before, *::after { box-sizing: border-box; }
      body { margin: 0; font-family: system-ui, sans-serif; overflow-wrap: anywhere; }
      img, svg, video { max-width: 100%; height: auto; }
      Page container: width: 100%; max-width: 1100px; margin: 0 auto; padding: 0 16px;
R-L2  Card grids: display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 16px;
      Flex rows use flex-wrap: wrap. Use %, rem, clamp() or max-width, never a fixed width above 100%.
      Tables sit inside a div with overflow-x: auto.
R-L3  On narrow screens navigation is a menu button that toggles a list with useState(false).
      Buttons and links have hover and focus-visible styles and a short transition.
R-L4  Valid CSS only: no spaces inside selectors (button:hover, ::before) and every brace closed.
      Check: no sideways scroll at 375 px and at 1280 px; the build passes.
R-F1  Answer with fenced code blocks only: one fenced block per file (three backticks), no prose.
      The first line inside each block is the file path label, exactly like: // filepath: src/App.jsx
R-F2  Write every file completely and keep the code compact, so the answer ends before the output limit.
      Write every file you import, and only those.
