---
name: behaviour-forms
version: v1
tokens_estimate: 114
---

Form rules.
- Controlled inputs (value and onChange). Every input has a label linked with htmlFor and id.
- Validate on submit and on blur. Show the message under the field in a role="alert" element. Email check: a simple pattern such as /^[^@\s]+@[^@\s]+\.[^@\s]+$/.
- On a valid submit show a visible success message (replace the form or show a banner) and clear the fields. No network calls.
- Required fields are marked and cannot be submitted empty.
