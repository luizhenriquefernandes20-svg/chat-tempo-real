import { useState } from "react";

import { ChatRoom } from "./components/ChatRoom";
import { JoinForm } from "./components/JoinForm";
import "./App.css";

export default function App() {
  const [session, setSession] = useState<{ name: string; room: string } | null>(null);

  if (!session) {
    return <JoinForm onJoin={(name, room) => setSession({ name, room })} />;
  }

  return <ChatRoom name={session.name} room={session.room} onLeave={() => setSession(null)} />;
}
