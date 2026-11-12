# R-assets: pictures, data, network
R-A1  Pictures: use emoji or initials as plain TEXT inside tags, inline <svg>, or CSS gradients.
      There are no image, icon or font files in this project, so never point src= or url() at a file.
R-A2  Data lives in src/data.js as an exported array. The app is static: no fetch, no /api paths, no
      external links or CDN scripts. Fonts: system-ui.
      Check: the page loads with zero failed requests.
