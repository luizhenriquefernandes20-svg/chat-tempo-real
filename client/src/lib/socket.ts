import { io } from "socket.io-client";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:4000";

// autoConnect: false — a conexão só é aberta quando o usuário entra em uma sala,
// e o socket.io-client já cuida de reconexão automática com backoff em caso de
// instabilidade de rede (o desafio descrito no README).
export const socket = io(SERVER_URL, { autoConnect: false });
