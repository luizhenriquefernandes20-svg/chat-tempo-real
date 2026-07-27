require("dotenv").config();

const http = require("http");

const cors = require("cors");
const express = require("express");
const { Server } = require("socket.io");

const { RoomManager } = require("./roomManager");

const PORT = process.env.PORT || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5174";
const MAX_HISTORY = 50;

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN }));
app.get("/health", (req, res) => res.json({ status: "ok" }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN },
});

const rooms = new RoomManager();
const history = new Map(); // room -> array de mensagens (bounded)

/**
 * Suporte opcional a adapter Redis: se REDIS_URL estiver configurada, os
 * eventos emitidos com `io.to(room).emit(...)` são propagados via Redis
 * Pub/Sub para todas as instâncias do servidor, permitindo escalar
 * horizontalmente sem perder mensagens entre instâncias. Sem REDIS_URL, o
 * servidor roda normalmente com o adapter padrão em memória (uma instância).
 */
async function setupAdapter() {
  if (!process.env.REDIS_URL) {
    console.log("REDIS_URL não configurada — usando adapter em memória (single-instance).");
    return;
  }
  try {
    const { createAdapter } = require("@socket.io/redis-adapter");
    const { createClient } = require("redis");
    const pubClient = createClient({ url: process.env.REDIS_URL });
    const subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
    console.log("Adapter Redis conectado — pronto para escalar horizontalmente.");
  } catch (err) {
    console.error("Falha ao conectar no Redis, seguindo com adapter em memória:", err.message);
  }
}

function pushHistory(room, message) {
  if (!history.has(room)) history.set(room, []);
  const list = history.get(room);
  list.push(message);
  if (list.length > MAX_HISTORY) list.shift();
}

io.on("connection", (socket) => {
  socket.on("join_room", ({ room, name }) => {
    if (!room || !name) return;

    socket.data.room = room;
    socket.data.name = name;
    socket.join(room);

    rooms.join(room, socket.id, name);

    socket.emit("room_history", history.get(room) || []);
    io.to(room).emit("room_users", rooms.listUsers(room));

    const systemMessage = {
      type: "system",
      text: `${name} entrou na sala.`,
      timestamp: Date.now(),
    };
    pushHistory(room, systemMessage);
    socket.to(room).emit("chat_message", systemMessage);
  });

  socket.on("chat_message", ({ text }) => {
    const { room, name } = socket.data;
    if (!room || !text || !text.trim()) return;

    const message = {
      type: "message",
      name,
      text: text.trim().slice(0, 1000),
      timestamp: Date.now(),
      socketId: socket.id,
    };
    pushHistory(room, message);
    io.to(room).emit("chat_message", message);
  });

  socket.on("typing", (isTyping) => {
    const { room, name } = socket.data;
    if (!room) return;
    socket.to(room).emit("typing", { name, isTyping: !!isTyping });
  });

  socket.on("disconnect", () => {
    const affected = rooms.leaveAll(socket.id);
    for (const { room, name } of affected) {
      const systemMessage = {
        type: "system",
        text: `${name} saiu da sala.`,
        timestamp: Date.now(),
      };
      pushHistory(room, systemMessage);
      io.to(room).emit("chat_message", systemMessage);
      io.to(room).emit("room_users", rooms.listUsers(room));
    }
  });
});

setupAdapter().finally(() => {
  server.listen(PORT, () => {
    console.log(`Servidor de chat rodando em http://localhost:${PORT}`);
  });
});
