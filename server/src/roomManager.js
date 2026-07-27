/**
 * Estado de presença em memória: quem está em qual sala.
 *
 * Isso funciona perfeitamente com uma única instância do servidor. Se o
 * servidor escalar para múltiplas instâncias atrás de um load balancer, cada
 * instância só saberia dos sockets conectados a ela — mensagens enviadas na
 * instância A nunca chegariam a um usuário conectado na instância B.
 *
 * A solução para isso é o adapter Redis do Socket.io (ver src/index.js):
 * ele usa Redis Pub/Sub para propagar eventos de "broadcast" entre todas as
 * instâncias, então o RoomManager de cada processo continua controlando só a
 * própria memória, mas o `io.to(room).emit(...)` alcança todo mundo.
 */
class RoomManager {
  constructor() {
    this.rooms = new Map(); // room -> Map<socketId, { name }>
  }

  join(room, socketId, name) {
    if (!this.rooms.has(room)) {
      this.rooms.set(room, new Map());
    }
    this.rooms.get(room).set(socketId, { name });
  }

  leave(room, socketId) {
    const members = this.rooms.get(room);
    if (!members) return;
    members.delete(socketId);
    if (members.size === 0) {
      this.rooms.delete(room);
    }
  }

  /** Remove o socket de todas as salas (chamado no disconnect). Retorna a lista de salas afetadas. */
  leaveAll(socketId) {
    const affected = [];
    for (const [room, members] of this.rooms.entries()) {
      if (members.has(socketId)) {
        const { name } = members.get(socketId);
        members.delete(socketId);
        affected.push({ room, name });
        if (members.size === 0) this.rooms.delete(room);
      }
    }
    return affected;
  }

  listUsers(room) {
    const members = this.rooms.get(room);
    if (!members) return [];
    return Array.from(members.values()).map((m) => m.name);
  }
}

module.exports = { RoomManager };
