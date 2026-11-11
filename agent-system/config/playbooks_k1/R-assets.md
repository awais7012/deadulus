# R-assets: files and network
R-A1  RULE: Never reference an image, icon or font file. No <img src="x.jpg">, no url(photo.png),
      no placeholder.jpg, no logo.svg file.
      WHY: the file does not exist, the browser gets a 404, and the whole app counts as broken.
      DO: use a CSS gradient, an inline <svg>, a coloured circle with initials, or an emoji written as TEXT.
      DON'T: <img src="/placeholder.jpg" />   <img src="☕" /> (an emoji in src is a URL, it 404s).
      CHECK: no failed request and no console.error while the page loads.
R-A2  RULE: Never fetch(), axios or call an /api path. This is a static app with no server.
      WHY: the dev server answers with an HTML page and JSON.parse then crashes.
      DO: keep data in data.js as an exported array and import it.
      DON'T: fetch('/api/products')
      CHECK: no failed request, no "Unexpected token <".
R-A3  RULE: Never load anything from an external URL (CDN script, remote image, web font link).
      WHY: nothing outside the app can be relied on.
      DO: system fonts (font-family: system-ui, sans-serif) and inline SVG.
