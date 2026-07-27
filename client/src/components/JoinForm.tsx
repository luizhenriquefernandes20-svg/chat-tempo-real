import { useState } from "react";
import type { FormEvent } from "react";

export function JoinForm({
  onJoin,
}: {
  onJoin: (name: string, room: string) => void;
}) {
  const [name, setName] = useState("");
  const [room, setRoom] = useState("geral");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !room.trim()) return;
    onJoin(name.trim(), room.trim());
  }

  return (
    <div className="join-screen">
      <form className="join-card" onSubmit={handleSubmit}>
        <h1>💬 Chat em Tempo Real</h1>
        <p>Entre com seu nome e o nome da sala. Salas são privadas: só quem sabe o nome consegue entrar.</p>

        <label>
          Seu nome
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Luiz"
            maxLength={30}
            autoFocus
            required
          />
        </label>

        <label>
          Sala
          <input
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Ex: equipe-dev"
            maxLength={40}
            required
          />
        </label>

        <button type="submit">Entrar na sala</button>
      </form>
    </div>
  );
}
