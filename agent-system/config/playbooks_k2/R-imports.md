# R-imports: files, packages, names
R-I1  Packages: only react, react-dom. No router: for several pages keep useState('home') and render
      by its value.
R-I2  Files: src/App.jsx, src/data.js, src/index.css. Add another file only if the task asks for it.
      Files sit side by side, so import with ./ (from './data').
R-I3  Every name you import is exported by that file with the same name. Import every hook you use:
      import { useState, useEffect } from 'react'.
R-I4  Declare every variable you use. Each name in JSX or in a handler comes from useState, props, or a
      const you wrote. Selection state (size, colour, filter, tab, search text, quantity) is a useState
      declared at the top of the component that reads it.
      Before you answer, read your code once and confirm every name has a declaration.
      Check: the page loads without "X is not defined".
