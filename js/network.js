// 德州扑克 — WebSocket 网络客户端

const Network = {
  ws: null,
  connected: false,
  clientId: null,
  username: null,
  roomCode: null,
  handlers: {},
  reconnectTimer: null,
  serverUrl: 'ws://localhost:8080',

  connect(url) {
    if (url) this.serverUrl = url;
    if (this.ws) this.ws.close();

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.serverUrl);
      this.ws.onopen = () => {
        this.connected = true;
        if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
        if (this.username) {
          this.send({ type: 'set_username', username: this.username });
        }
        resolve();
      };
      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this._handle(msg);
        } catch (e) {}
      };
      this.ws.onclose = () => {
        this.connected = false;
        this._trigger('disconnected');
        // 自动重连
        if (!this.reconnectTimer) {
          this.reconnectTimer = setTimeout(() => this.connect(), 3000);
        }
      };
      this.ws.onerror = () => { reject(new Error('连接失败')); };
    });
  },

  send(msg) {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(msg));
    }
  },

  on(event, handler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
  },

  off(event, handler) {
    if (!this.handlers[event]) return;
    this.handlers[event] = this.handlers[event].filter(h => h !== handler);
  },

  _trigger(event, data) {
    if (this.handlers[event]) {
      for (const h of this.handlers[event]) h(data);
    }
  },

  _handle(msg) {
    switch (msg.type) {
      case 'connected':
        this.clientId = msg.clientId;
        this._trigger('connected', msg);
        break;
      case 'error':
        this._trigger('error', msg.message);
        break;
      case 'room_list':
        this._trigger('room_list', msg.rooms);
        break;
      case 'room_created':
        this.roomCode = msg.roomCode;
        this._trigger('room_created', msg);
        break;
      case 'room_joined':
        this.roomCode = msg.roomCode;
        this._trigger('room_joined', msg);
        break;
      case 'room_left':
        this.roomCode = null;
        this._trigger('room_left');
        break;
      case 'player_joined':
        this._trigger('player_joined', msg);
        break;
      case 'player_left':
        this._trigger('player_left', msg);
        break;
      case 'player_ready':
        this._trigger('player_ready', msg);
        break;
      case 'game_started':
        this._trigger('game_started');
        break;
      case 'game_update':
        this._trigger('game_update', msg.state);
        break;
      case 'your_turn':
        this._trigger('your_turn', msg);
        break;
      case 'hand_result':
        this._trigger('hand_result', msg);
        break;
      case 'player_action':
        this._trigger('remote_action', msg);
        break;
      case 'chat_message':
        this._trigger('chat_message', msg);
        break;
      case 'player_disconnected':
        this._trigger('player_disconnected', msg);
        break;
      case 'players_eliminated':
        this._trigger('players_eliminated', msg);
        break;
      case 'game_paused':
        this._trigger('game_paused', msg);
        break;
    }
  }
};
