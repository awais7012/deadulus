import { ChatThread } from "@/components/blocks/chat-thread";
import type { ChatThreadMessage } from "@/components/blocks/chat-thread";
export function Conversation({ rows, send }: { rows: ChatThreadMessage[]; send: (text: string) => void }) {
  return <ChatThread messages={rows} pending={false} onSend={send} />;
}
