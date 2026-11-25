import { useState } from "react";
import { MODEL_BRAND, MODEL_CONTACT } from "@/lib/shop/fixture";

const MESSAGES = "daedalus.shop.messages.v1";

export function ShopContactPage() {
  const [sent, setSent] = useState(false);
  const rows = [["Email", MODEL_CONTACT.email], ["Phone", MODEL_CONTACT.phone],
                ["Address", MODEL_CONTACT.address], ["Hours", MODEL_CONTACT.hours]];
  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Contact {MODEL_BRAND}</h1>
      <dl className="pt-4 text-sm leading-6">
        {rows.map(([k, v]) => (<div key={k} className="flex gap-3 py-1"><dt className="w-24 text-muted-foreground">{k}</dt><dd>{v}</dd></div>))}
      </dl>
      <form className="flex flex-col gap-2 pt-6 text-sm" onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget as HTMLFormElement);
        const msg = { name: String(fd.get("name") ?? ""), email: String(fd.get("email") ?? ""),
                      message: String(fd.get("message") ?? ""), at: new Date().toISOString() };
        try {
          const prev = JSON.parse(localStorage.getItem(MESSAGES) ?? "[]");
          localStorage.setItem(MESSAGES, JSON.stringify([...prev, msg]));
        } catch { /* denied storage */ }
        setSent(true);
      }}>
        <label>Name<input name="name" required aria-label="Your name" className="ml-2 border px-2 py-1" /></label>
        <label>Email<input name="email" type="email" required aria-label="Your email" className="ml-2 border px-2 py-1" /></label>
        <label>Message<textarea name="message" required aria-label="Your message" className="ml-2 w-full border px-2 py-1" /></label>
        <button type="submit" className="w-fit border px-3 py-1">Send message</button>
        {sent ? <p data-contactus="sent" className="text-xs text-muted-foreground">Saved in this browser only — demo form, no server.</p> : null}
      </form>
    </section>
  );
}
