# R-imports: files and packages
R-I1  RULE: Import only these packages: react, react-dom. Nothing else.
      WHY: anything else is not installed and the build fails (axios, postcss plugins, icon libraries).
      DON'T: import axios from 'axios'     import { Link } from 'react-router-dom'
R-I2  RULE: No router. For several pages keep a useState('home') view and render by its value.
      WHY: react-router-dom is not installed.
R-I3  RULE: Prefer exactly three files: src/App.jsx, src/data.js, src/index.css. Add another file only
      if the task requires it, and then list it first.
      WHY: every extra file adds an import that can be wrong. Failed runs came from extra files.
R-I4  RULE: Files in src/ sit side by side. Import them with ./ (from './data'), never ../ .
      WHY: from '../data' inside src/ProductGrid.jsx points outside src and fails.
R-I5  RULE: Every import needs a matching export. If you write import { products } from './data',
      data.js must contain export const products = [...]. A default export is imported without braces.
      WHY: "X is not exported by Y" repeated three times in a row in failed runs.
R-I6  RULE: Keep state inside App with useState. Do not create store, slice, context or reducer files.
R-I7  RULE: Import every hook you use: import { useState, useEffect } from 'react'.
      WHY: "useState is not defined" crashes the page.
      CHECK: the build passes and no unresolved import is reported.
