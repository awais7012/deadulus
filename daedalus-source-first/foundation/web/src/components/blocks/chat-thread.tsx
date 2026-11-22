import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Send, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ChatThreadMessage {
  id: string | number;
  role: "user" | "assistant";
  content: string;
}

/** Adapted from supplied chat components: one file, typed props, frozen Button/Input reused. */
export function ChatMessage({ role, content }: { role: "user" | "assistant"; content: string }) {
  const isUser = role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className={cn("mb-6 flex gap-4", isUser ? "justify-end" : "justify-start")}
    >
      {!isUser && (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/20">
          <Sparkles className="size-4 text-primary" />
        </div>
      )}
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-6 py-4",
          isUser ? "bg-secondary text-secondary-foreground" : "bg-card text-card-foreground",
        )}
      >
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{content}</p>
      </div>
      {isUser && (
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
          <User className="size-4 text-muted-foreground" />
        </div>
      )}
    </motion.div>
  );
}

export function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="mb-6 flex gap-4"
      aria-label="Assistant is typing"
      role="status"
    >
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/20">
        <Sparkles className="size-4 text-primary" />
      </div>
      <div className="rounded-2xl bg-card px-6 py-4">
        <div className="flex gap-1.5">
          {[0, 1, 2].map((index) => (
            <motion.div
              key={index}
              className="size-2 rounded-full bg-primary/60"
              animate={{ scale: [1, 1.2, 1], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: index * 0.2 }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export interface ChatThreadProps {
  messages: ChatThreadMessage[];
  pending: boolean;
  error?: string | null;
  onSend: (text: string) => void;
  placeholder?: string;
  emptyLabel?: string;
}

export function ChatThread({
  messages,
  pending,
  error,
  onSend,
  placeholder = "Write a message…",
  emptyLabel = "Start the conversation.",
}: ChatThreadProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || pending) return;
    setDraft("");
    onSend(text);
  }

  return (
    <div className="flex h-[28rem] flex-col">
      <div className="flex-1 overflow-y-auto py-4">
        {messages.length === 0 && !pending ? (
          <p className="grid h-full place-items-center text-sm text-muted-foreground">{emptyLabel}</p>
        ) : (
          <>
            {messages.map((message) => (
              <ChatMessage key={message.id} role={message.role} content={message.content} />
            ))}
            <AnimatePresence>{pending && <TypingIndicator />}</AnimatePresence>
          </>
        )}
        <div ref={endRef} />
      </div>
      {error && <p role="alert" className="pb-2 text-sm text-destructive">{error}</p>}
      <form onSubmit={submit} className="flex gap-3 border-t pt-4">
        <Input
          aria-label="Message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={placeholder}
          disabled={pending}
        />
        <Button type="submit" size="icon" disabled={pending || !draft.trim()} aria-label="Send">
          <Send className="size-4" />
        </Button>
      </form>
    </div>
  );
}
