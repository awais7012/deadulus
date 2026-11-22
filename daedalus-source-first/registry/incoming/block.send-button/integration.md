# Send a reference chat message

1. The form supplies text and derives the visual state from its active request.
2. The mutation sends `{text: string}`. The response is an array with `id: string | number`, `role: "user" | "assistant"` and `content: string`. The button receives only its state, optional labels and disabled flag.
3. `SendMessageDemo` uses `api.sendChat` for `POST /api/chat`.
4. Express applies strict Zod validation, trims text and enforces 1–2000 characters. The frontend validates the returned rows with `toChatMessages`.
5. Chat history resides in the shared `messages` table.
6. The existing chat route uses parameterized INSERTs and reads rows ordered by id. The assistant response is deterministic.
7. Submitting sets flying. A pending request switches to sending after 650 ms. The API result drives sent or error.
8. Busy controls guard focus and duplicate sends. The loading state clears on success and failure.
9. Blank input disables the action. Changing the input resets the completed state.
10. A failed request keeps the text and presents an alert. There is no local fallback or synthetic success.
11. A user can retry a failed request. The existing route has no idempotency key. An ambiguous transport failure can produce a duplicate on manual retry.
12. Click or keyboard submission uses the native parent form. Updating state is the form owner's responsibility.
13. The backend writes the user message and a reply using two separate statements. Atomicity and private conversations require additional domain work.
14. The reference endpoint is public and shared. The API client includes the foundation request header. Use a session- and ownership-checked endpoint for private correspondence.
15. Exercise successful submission, delayed response, disabled repeated activation, failure, retry and reduced motion with `scripts/verify_intake.py`. Compare a live test message with its row in MySQL before accepting persistence.
