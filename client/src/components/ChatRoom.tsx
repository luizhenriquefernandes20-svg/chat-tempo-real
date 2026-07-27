import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { socket } from "../lib/socket";
import type { ChatMessage } from "../lib/types";

const TYPING_TIMEOUT_MS = 2000;

export function ChatRoom({
  name,
  room,
  onLeave,
}: {
  name: string;
  room: string;
  onLeave: () => void;
}) {
  const [connected, setConnected] = useState(socket.connected);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [users, setUsers] = useState<string[]>([]);
  const [typingNames, setTypingNames] = useState<string[]>([]);
  const [draft, setDraft] = useState("");

  const listRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    socket.connect();

    function handleConnect() {
      setConnected(true);
      // Reenviar join_room garante que, se a conexão caiu e reconectou
      // (novo socket.id), o servidor nos re-adicione à sala e reenvie o
      // histórico + lista de usuários atualizada.
      socket.emit("join_room", { room, name });
    }

    function handleDisconnect() {
      setConnected(false);
      setTypingNames([]);
    }

    function handleHistory(history: ChatMessage[]) {
      setMessages(history);
    }

    function handleMessage(message: ChatMessage) {
      setMessages((prev) => [...prev, message]);
    }

    function handleUsers(list: string[]) {
      setUsers(list);
    }

    function handleTyping({ name: who, isTyping }: { name: string; isTyping: boolean }) {
      setTypingNames((prev) => {
        if (isTyping) return prev.includes(who) ? prev : [...prev, who];
        return prev.filter((n) => n !== who);
      });
    }

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("room_history", handleHistory);
    socket.on("chat_message", handleMessage);
    socket.on("room_users", handleUsers);
    socket.on("typing", handleTyping);

    if (socket.connected) handleConnect();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("room_history", handleHistory);
      socket.off("chat_message", handleMessage);
      socket.off("room_users", handleUsers);
      socket.off("typing", handleTyping);
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, name]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function handleDraftChange(value: string) {
    setDraft(value);
    socket.emit("typing", true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => socket.emit("typing", false), TYPING_TIMEOUT_MS);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    socket.emit("chat_message", { text: draft });
    setDraft("");
    socket.emit("typing", false);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
  }

  const othersTyping = typingNames.filter((n) => n !== name);

  return (
    <div className="chat-screen">
      <aside className="sidebar">
        <div>
          <div className="room-label">Sala</div>
          <div className="room-name">#{room}</div>
        </div>

        <div className={`status ${connected ? "online" : "offline"}`}>
          <span className="dot" />
          {connected ? "Conectado" : "Reconectando..."}
        </div>

        <div className="users-label">Participantes ({users.length})</div>
        <ul className="users-list">
          {users.map((u) => (
            <li key={u}>{u === name ? `${u} (você)` : u}</li>
          ))}
        </ul>

        <button className="leave-btn" onClick={onLeave}>
          Sair da sala
        </button>
      </aside>

      <main className="chat-main">
        <div className="messages" ref={listRef}>
          {messages.map((m, i) =>
            m.type === "system" ? (
              <div className="system-message" key={i}>
                {m.text}
              </div>
            ) : (
              <div key={i} className={`message ${m.name === name ? "own" : ""}`}>
                <div className="message-author">{m.name === name ? "Você" : m.name}</div>
                <div className="message-bubble">{m.text}</div>
              </div>
            )
          )}
        </div>

        <div className="typing-indicator">
          {othersTyping.length > 0
            ? `${othersTyping.join(", ")} ${othersTyping.length > 1 ? "estão" : "está"} digitando...`
            : " "}
        </div>

        <form className="composer" onSubmit={handleSubmit}>
          <input
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            placeholder="Digite uma mensagem..."
            maxLength={1000}
          />
          <button type="submit" disabled={!connected || !draft.trim()}>
            Enviar
          </button>
        </form>
      </main>
    </div>
  );
}
