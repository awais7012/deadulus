import { useRef, useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SendButton, type SendState } from "@/components/blocks/send-button/send-button";
import { api } from "@/lib/api";
import { toChatMessages } from "@/lib/blocks/adapters";

export function SendMessageDemo() {
  const [text, setText] = useState("");
  const [state, setState] = useState<SendState>("idle");
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !text.trim()) return;
    pending.current = true;
    setNotice("");
    setState("flying");
    const timer = window.setTimeout(() => setState("sending"), 650);
    try {
      const messages = toChatMessages(await api.sendChat(text.trim()));
      if (!messages.some(message => message.role === "user" && message.content === text.trim())) {
        throw new Error("The server did not confirm the message.");
      }
      setNotice("Message saved.");
      setText("");
      setState("sent");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Message could not be sent.");
      setState("error");
    } finally {
      window.clearTimeout(timer);
      pending.current = false;
    }
  }
  return <form onSubmit={submit} className="grid max-w-md gap-3 rounded-lg border bg-card p-5">
    <Label htmlFor="intake-message">Message the reference assistant</Label>
    <Input id="intake-message" required maxLength={2000} value={text}
      disabled={state === "flying" || state === "sending"}
      onChange={event => { setText(event.target.value); setState("idle"); setNotice(""); }} />
    <div><SendButton state={state} disabled={!text.trim()} /></div>
    {notice && <p role={state === "error" ? "alert" : "status"} className="text-sm">{notice}</p>}
  </form>;
}
