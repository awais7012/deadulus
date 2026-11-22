# Animated send button

A pill-shaped submit control changes from an envelope to flight trails, a waiting spinner and a drawn checkmark with a short confetti burst. Failure exposes a retry label. It fits a contact form, support composer or feedback workflow with a single pending submission. A navigation link or progress bar needs different semantics.

Import `SendButton` and `SendState` from `@/components/blocks/send-button/send-button`. The required `state` accepts `"idle" | "flying" | "sending" | "sent" | "error"`. Optional `disabled?: boolean` adds a caller restriction. Optional `labels?: Partial<Record<SendState, string>>` overrides individual captions and accessible names. The native form receives submit events. React, lucide-react and the adjacent motion stylesheet are required. The block requires no context provider.

The primary and destructive background/foreground pairs come from the foundation theme. Change labels, form behavior and semantic colors per instance. Keep the icon stage, animation classes and keyframes together. The button adapts to its label width. Busy and completed states disable repeat activation. Reduced motion disables movement and hides confetti while retaining the checkmark and text. Screen readers receive the state label and busy flag.

The typechecked example is in `example.tsx`. The real form is `foundation/web/src/pages/SendMessageDemo.tsx` on `/lab`. See `integration.md` for its network contract and the intake browser report for the tested viewports and states.
