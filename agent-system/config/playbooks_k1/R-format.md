# R-format: how to answer
R-F1  RULE: Answer with fenced code blocks only. One block per file. No explanations, no prose before or after.
R-F2  RULE: The first line inside every block is the file path label, exactly like this example:
      // filepath: src/App.jsx
      WHY: a block without the label cannot be applied and the whole answer is discarded.
R-F3  RULE: Write every file completely. Never write "...rest of code", never leave a block open.
      Keep the code compact so the answer ends before the output limit: short data arrays (6 items),
      small CSS, no comments.
R-F4  RULE: Write all the files you import, and only those. If App.jsx imports ./data, a data.js block must exist.
