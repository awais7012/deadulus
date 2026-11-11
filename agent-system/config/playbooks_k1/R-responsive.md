# R-responsive: layout and CSS that survives a phone
R-R1  RULE: Start index.css with these lines:
      *, *::before, *::after { box-sizing: border-box; }
      body { margin: 0; font-family: system-ui, sans-serif; overflow-wrap: anywhere; }
      img, svg, video { max-width: 100%; height: auto; }
R-R2  RULE: Page container: width: 100%; max-width: 1100px; margin: 0 auto; padding: 0 16px;
R-R3  RULE: Card grids use auto-fit, never a fixed number of pixel columns:
      display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 16px;
R-R4  RULE: No fixed width larger than 100%. Use %, rem, clamp() or max-width. Flex rows get flex-wrap: wrap.
      WHY: sideways scrolling at 375 px was the most common layout failure.
R-R5  RULE: Navigation: on narrow screens show a menu button that toggles a list with useState(false).
      Tables go inside a div with overflow-x: auto.
R-R6  RULE: Every button and link has a hover and a focus-visible style and a short transition:
      button { transition: background 0.15s, transform 0.15s; cursor: pointer; }
      button:hover { transform: translateY(-1px); }
      button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
R-R7  RULE: Write valid CSS. Selectors have no spaces inside (button:hover, ::before). Close every brace.
      WHY: the CSS minifier rejects stray spaces and unclosed blocks and the build fails.
      CHECK: no horizontal scroll at 375 px and at 1280 px; the build passes.
