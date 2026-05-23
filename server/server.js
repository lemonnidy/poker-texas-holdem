// 德州扑克 — WebSocket 多人服务器

const { WebSocketServer } = require('ws');
const GameRoom = require('./game-room');

const PORT = process.env.PORT || 8080;
const rooms = new Map(); // roomCode → GameRoom
const clients = new Map(); // ws → { id, username, roomCode }

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function uniqueRoomCode() {
  let code;
  do { code = generateRoomCode(); } while (rooms.has(code));
  return code;
}

const wss = new WebSocketServer({ port: PORT });
console.log(`Poker server running on port ${PORT}`);

wss.on('connection', (ws) => {
  const clientId = 'c' + Date.now() + Math.random().toString(36).slice(2, 6);
  clients.set(ws, { id: clientId });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }

    const client = clients.get(ws);
    if (!client) return;

    switch (msg.type) {
      case 'set_username': {
        client.username = msg.username;
        ws.send(JSON.stringify({ type: 'connected', clientId }));
        break;
      }

      case 'get_rooms': {
        const list = [...rooms.values()].map(r => r.toListEntry());
        ws.send(JSON.stringify({ type: 'room_list', rooms: list }));
        break;
      }

      case 'create_room': {
        if (!client.username) { ws.send(JSON.stringify({ type: 'error', message: '请先设置昵称' })); break; }
        const code = uniqueRoomCode();
        const room = new GameRoom(code, {
          roomName: msg.roomName || (client.username + '的牌局'),
          maxPlayers: msg.maxPlayers || 6,
          startingChips: msg.startingChips || 10000,
          smallBlind: msg.smallBlind || 50,
          bigBlind: msg.bigBlind || 100,
        });
        rooms.set(code, room);
        const result = room.addPlayer(clientId, client.username, ws);
        if (result.error) {
          rooms.delete(code);
          ws.send(JSON.stringify({ type: 'error', message: result.error }));
          break;
        }
        client.roomCode = code;
        ws.send(JSON.stringify({ type: 'room_created', roomCode: code, room: room.toListEntry() }));
        break;
      }

      case 'join_room': {
        if (!client.username) { ws.send(JSON.stringify({ type: 'error', message: '请先设置昵称' })); break; }
        const room = rooms.get(msg.roomCode?.toUpperCase());
        if (!room) { ws.send(JSON.stringify({ type: 'error', message: '房间不存在' })); break; }
        const result = room.addPlayer(clientId, client.username, ws);
        if (result.error) { ws.send(JSON.stringify({ type: 'error', message: result.error })); break; }
        client.roomCode = msg.roomCode.toUpperCase();
        ws.send(JSON.stringify({ type: 'room_joined', roomCode: client.roomCode, room: room.toListEntry() }));
        room.broadcast({ type: 'player_joined', username: client.username, playerCount: room.players.length });
        break;
      }

      case 'leave_room': {
        if (!client.roomCode) break;
        const room = rooms.get(client.roomCode);
        if (room) {
          room.removePlayer(clientId);
          if (room.players.filter(p => p.isHuman && !p.isDisconnected).length === 0) {
            rooms.delete(client.roomCode);
            console.log(`Room ${client.roomCode} deleted (empty)`);
          }
        }
        client.roomCode = null;
        ws.send(JSON.stringify({ type: 'room_left' }));
        break;
      }

      case 'ready': {
        if (!client.roomCode) break;
        const room = rooms.get(client.roomCode);
        if (room) room.setReady(clientId);
        break;
      }

      case 'player_action': {
        if (!client.roomCode) break;
        const room = rooms.get(client.roomCode);
        if (room) room.handleAction(clientId, msg.action, msg.amount);
        break;
      }

      case 'chat': {
        if (!client.roomCode || !msg.message) break;
        const room = rooms.get(client.roomCode);
        if (room) room.broadcast({ type: 'chat_message', username: client.username, message: msg.message });
        break;
      }

      default:
        ws.send(JSON.stringify({ type: 'error', message: '未知消息类型: ' + msg.type }));
    }
  });

  ws.on('close', () => {
    const client = clients.get(ws);
    if (client?.roomCode) {
      const room = rooms.get(client.roomCode);
      if (room) {
        room.removePlayer(client.id);
        if (room.players.filter(p => p.isHuman && !p.isDisconnected).length === 0) {
          rooms.delete(client.roomCode);
        }
      }
    }
    clients.delete(ws);
  });

  ws.on('error', () => {});
});

// 定期清理空房间
setInterval(() => {
  for (const [code, room] of rooms) {
    if (room.players.filter(p => p.isHuman && !p.isDisconnected).length === 0) {
      rooms.delete(code);
    }
  }
}, 60000);
