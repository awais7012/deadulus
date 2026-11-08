---
name: behaviour-states
version: v1
tokens_estimate: 142
---

Interaction and state-of-the-UI rules.
- Every list that can be empty has an empty state: one friendly sentence and, where it makes sense, a button.
- Do not add fake loading spinners or fake network delays.
- Every interactive element has hover, active and focus-visible styles; disabled buttons look disabled.
- Use real <button> for actions and <a> for links. Icon-only buttons need an aria-label.
- Drawers and dialogs close with their close button, a click on the overlay, and the Escape key.
- Confirm nothing with browser dialogs (no alert, confirm or prompt).
