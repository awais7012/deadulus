---
name: behaviour-state
version: v1
tokens_estimate: 221
---

State rules.
- Keep all state in React (useState, or useReducer for lists such as a cart). No backend, no network calls, no localStorage.
- Store only the minimum (for a cart: id and qty). Derive totals and counts from state when rendering; never store derived values.
- Keep numbers as numbers and format only for display (toFixed(2) or Intl.NumberFormat). Guard with `|| 0` so NaN can never appear.
- Update state immutably (map, filter, spread). Give every list item a stable key from its id.
- Reducer pattern (about the size to write):
```
function reducer(state, action) {
  switch (action.type) {
    case 'add': return state.some(i => i.id === action.id)
      ? state.map(i => i.id === action.id ? { ...i, qty: i.qty + 1 } : i)
      : [...state, { id: action.id, qty: 1 }];
    case 'remove': return state.filter(i => i.id !== action.id);
    default: return state;
  }
}
```
