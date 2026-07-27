# 💬 Chat em Tempo Real

Aplicação de chat com salas privadas, mensagens instantâneas e indicador de "digitando", construída com Socket.io e React.

## O problema

Comunicação instantânea exige baixa latência e conexões bidirecionais contínuas — algo que o modelo tradicional de requisição/resposta HTTP não atende bem. Esta aplicação usa WebSockets (via Socket.io) para manter clientes conectados em tempo real, com salas que funcionam como espaços privados: só quem sabe o nome da sala consegue entrar.

## Screenshots

### Tela de entrada
![Tela de entrada](screenshots/join-screen.png)

### Conversa em tempo real (dois usuários)
![Conversa](screenshots/chat-conversation.png)

## Funcionalidades

- **Salas privadas**: qualquer nome de sala cria um espaço isolado; não há lista pública de salas.
- **Mensagens instantâneas** com histórico: quem entra numa sala já em andamento vê as últimas mensagens.
- **Lista de participantes** atualizada em tempo real (entrada/saída).
- **Indicador de "digitando..."** por usuário.
- **Reconexão automática**: se a conexão cai, o cliente reconecta e ressincroniza sala, histórico e presença sozinho.

## Arquitetura & decisões técnicas

```
server/   Node.js + Express + Socket.io — estado de presença e histórico em memória
client/   React + Vite + socket.io-client
```

- **Estado de presença em memória** (`server/src/roomManager.js`): quem está em qual sala, por instância do processo.
- **Histórico limitado por sala** (últimas 50 mensagens): permite que quem entra (ou reconecta) veja o contexto recente sem guardar tudo indefinidamente.

### Desafio: conexões instáveis e estado distribuído entre instâncias

Duas frentes do mesmo problema:

1. **Conexão instável de um único cliente**: o `socket.io-client` já reconecta automaticamente com backoff. O ponto que exigia atenção era *ressincronizar o estado da aplicação* depois de reconectar — não bastava reconectar o socket, era preciso o cliente voltar a saber quem está na sala e quais foram as últimas mensagens. A solução (`client/src/components/ChatRoom.tsx`) reemite `join_room` a cada evento `connect` (inclusive o primeiro), e o servidor sempre responde com o histórico da sala e a lista atual de participantes — não importa se é a primeira conexão ou a quinquagésima reconexão, o cliente sempre termina ressincronizado.

2. **Escalar para múltiplas instâncias do servidor**: com mais de uma instância atrás de um load balancer, cada uma só enxergaria os sockets conectados a si mesma — uma mensagem enviada na instância A nunca chegaria a um usuário conectado na instância B. A solução preparada (mas opcional, ver `server/src/index.js`) é o **adapter Redis do Socket.io**: quando a variável `REDIS_URL` está definida, os eventos passam a ser propagados via Redis Pub/Sub entre todas as instâncias, então `io.to(room).emit(...)` alcança todo mundo, não só quem está conectado naquele processo. Sem `REDIS_URL`, o servidor roda normalmente com o adapter padrão em memória (single-instance) — modo usado no desenvolvimento e testado nas screenshots acima.

## Stack

`React` · `Node.js` · `Socket.io` · `WebSocket` · `Vite` · `TypeScript`

## Rodando localmente

**Servidor:**
```bash
cd server
npm install
cp .env.example .env
npm run dev
```

**Cliente** (em outro terminal):
```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Abra `http://localhost:5174`, entre com um nome e uma sala, e abra a mesma URL em outra aba/navegador com outro nome para conversar com você mesmo.

## Impacto

Demonstra comunicação bidirecional em tempo real com a resiliência que plataformas de mensageria de verdade precisam: reconexão transparente e um caminho claro para escalar horizontalmente sem reescrever a lógica de salas.
