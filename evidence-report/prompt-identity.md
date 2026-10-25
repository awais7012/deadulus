# Prompt identity

The sent text is **not duplicated** into the result files: no saved meta or raw file contains the prompt string (verified by grep). Every runner takes it from `config/prompts.json` and sends `prompt["text"]` as the single HumanMessage (and as the first message of every conversation). So the identity chain is: the file hash recorded during the study == the file hash now.

`config/prompts.json` sha256 now: `561c251f0f931c85d4311778ab2470cad35d8a2b395732fc47d297966be6f05f`  
recorded in run-manifest.json during the study: `561c251f0f931c85d4311778ab2470cad35d8a2b395732fc47d297966be6f05f`  
→ IDENTICAL

| prompt | type | chars | sha256 of the exact text sent |
|---|---|---|---|
| p1 | vanilla | 333 | `7eb8d7943458f4dfaef004b4b41aa8796867fd6925526ffdf4fd60fdb97632d4` |
| p2 | react | 522 | `3c265b86e727d30dff34f3feb7d4f47f9e688a391f6d1d1fd8bddb21cc00c734` |
| p3 | react | 631 | `65a91e9c39a76453e3f62f91bada0e984d21701d78e4191f05fd7aeedf4b1417` |
| p4 | react | 575 | `7be2940a1a26da13abe74431dbb8a46ba3da0662a2ecf5fb0023dc231316c633` |
| p5 | react | 574 | `fdbf762293fffef6262e13af674b9a3dac146f193416856e07e7f802e229eac4` |

## Verbatim text

### p1

```text
Make a todo app for me with HTML, CSS and JS. It should be good in UI and UX, interactive, and perform full CRUD operations (create, read, update, delete).

Return everything as ONE complete file named index.html with the CSS in a <style> tag and the JavaScript in a <script> tag. Return only that file in a single fenced code block.
```

### p2

```text
Make a todo app for me in React JS. It should be good in UI and UX, interactive, and perform full CRUD operations (create, read, update, delete).

Assume a fresh Vite + React project already exists (npm create vite, react template, no extra libraries installed). Return the full contents of every file you want to create or replace, each in its own fenced code block whose first line is a comment with the path, for example // filepath: src/App.jsx. Use only react and react-dom plus plain CSS. Do not give setup commands.
```

### p3

```text
Make an e-commerce storefront in React JS: a grid of 8 products (name, price, image placeholder), add to cart, a cart panel where quantity can be increased, decreased and items removed, and a running total. It should be good in UI and UX and interactive.

Assume a fresh Vite + React project already exists (npm create vite, react template, no extra libraries installed). Return the full contents of every file you want to create or replace, each in its own fenced code block whose first line is a comment with the path, for example // filepath: src/App.jsx. Use only react and react-dom plus plain CSS. Do not give setup commands.
```

## Is the p3 text the same for `p3-storefront` and `p3-ecommerce-react`?

**Yes — byte-identical.** There is only ONE p3 prompt in `config/prompts.json`, and the directory name differs purely by runner: `results*/*/p3-storefront/` for the local stage driver, `results-paid/*/p3-ecommerce-react/` for the paid pilot. Both call `runner.prompt_by_id("p3")`. The same applies to p2 (`p2-todo-react` in both trees). No diff exists to show.
