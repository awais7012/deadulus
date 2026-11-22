import { SendButton, type SendState } from "@/components/blocks/send-button/send-button";

export function Compose({ state, send }: { state: SendState; send: () => void }) {
  return <form onSubmit={event => { event.preventDefault(); send(); }}>
    <SendButton state={state} labels={{idle: "Send feedback", sent: "Feedback sent"}} />
  </form>;
}
