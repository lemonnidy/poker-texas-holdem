// 德州扑克 — 大厅 UI

const Lobby = {
  view: 'menu', // menu | lobby | room

  init() {
    this.bindEvents();
    this.showMenu();
  },

  bindEvents() {
    // 菜单按钮
    document.getElementById('btn-single-player').onclick = () => this.startSinglePlayer();
    document.getElementById('btn-online').onclick = () => this.showOnlineSetup();
    document.getElementById('btn-connect-server').onclick = () => this.connectToServer();

    // 大厅
    document.getElementById('btn-refresh-rooms').onclick = () => Network.send({ type: 'get_rooms' });
    document.getElementById('btn-create-room').onclick = () => this.createRoom();
    document.getElementById('btn-back-menu').onclick = () => { Network.send({ type: 'leave_room' }); this.showMenu(); };

    // 房间内
    document.getElementById('btn-leave-room').onclick = () => { Network.send({ type: 'leave_room' }); this.showLobby(); };
    document.getElementById('btn-ready').onclick = () => Network.send({ type: 'ready' });
    document.getElementById('btn-send-chat').onclick = () => this.sendChat();
    document.getElementById('chat-input').onkeydown = (e) => { if (e.key === 'Enter') this.sendChat(); };
    document.getElementById('btn-back-lobby').onclick = () => { Network.send({ type: 'leave_room' }); this.showLobby(); };

    // 加入房间
    document.getElementById('btn-join-room').onclick = () => {
      const code = document.getElementById('join-room-code').value.trim().toUpperCase();
      if (code) {
        Network.username = document.getElementById('online-username').value.trim() || '玩家';
        Network.send({ type: 'set_username', username: Network.username });
        Network.send({ type: 'join_room', roomCode: code });
      }
    };

    // 网络事件
    Network.on('connected', () => {
      UI.showNotification('已连接到服务器');
      this.showLobby();
      Network.send({ type: 'get_rooms' });
    });

    Network.on('error', (msg) => UI.showNotification(msg));

    Network.on('room_created', (data) => {
      this.showRoom(data);
      UI.showNotification('房间创建成功! 房间码: ' + data.roomCode);
    });

    Network.on('room_joined', (data) => {
      this.showRoom(data);
      UI.showNotification('加入房间成功!');
    });

    Network.on('room_list', (rooms) => this.renderRoomList(rooms));

    Network.on('player_joined', (msg) => {
      UI.showNotification(msg.username + ' 加入了房间');
    });

    Network.on('player_left', (msg) => {
      UI.showNotification(msg.username + ' 离开了房间');
    });

    Network.on('player_ready', () => {});

    Network.on('game_started', () => {
      // 切换到游戏视图
      document.getElementById('lobby-view').classList.add('hidden');
      document.getElementById('game-view').classList.remove('hidden');
    });

    Network.on('game_update', (state) => {
      OnlineGameController.updateFromServer(state);
    });

    Network.on('your_turn', (msg) => {
      OnlineGameController.onMyTurn(msg.validActions);
    });

    Network.on('hand_result', (result) => {
      UI.showHandResult(result);
    });

    Network.on('chat_message', (msg) => {
      this.addChatMessage(msg.username, msg.message);
    });

    Network.on('player_disconnected', (msg) => {
      UI.showNotification(msg.username + ' 断开连接');
    });

    Network.on('players_eliminated', (msg) => {
      UI.showNotification(msg.usernames.join(', ') + ' 被淘汰');
    });

    Network.on('game_paused', () => {
      UI.showNotification('玩家不足，等待新玩家...');
      document.getElementById('lobby-view').classList.remove('hidden');
      document.getElementById('game-view').classList.add('hidden');
      document.getElementById('room-view').classList.remove('hidden');
    });

    Network.on('room_left', () => this.showLobby());

    Network.on('disconnected', () => {
      UI.showNotification('与服务器断开连接');
      this.showMenu();
    });
  },

  showMenu() {
    this.view = 'menu';
    document.getElementById('menu-view').classList.remove('hidden');
    document.getElementById('lobby-view').classList.add('hidden');
    document.getElementById('room-view').classList.add('hidden');
    document.getElementById('game-view').classList.add('hidden');
    document.getElementById('online-setup').classList.add('hidden');
    document.getElementById('controls').innerHTML = '';
    if (document.getElementById('players-container')) document.getElementById('players-container').innerHTML = '';
  },

  startSinglePlayer() {
    document.getElementById('menu-view').classList.add('hidden');
    document.getElementById('lobby-view').classList.add('hidden');
    document.getElementById('room-view').classList.add('hidden');
    document.getElementById('game-view').classList.remove('hidden');
    SinglePlayerController.init();
  },

  showOnlineSetup() {
    document.getElementById('online-setup').classList.remove('hidden');
    document.getElementById('btn-connect-server').focus();
  },

  connectToServer() {
    const username = document.getElementById('online-username').value.trim() || '玩家';
    const serverUrl = document.getElementById('server-url').value.trim() || 'ws://localhost:8080';
    Network.username = username;
    Network.connect(serverUrl).then(() => {
      Network.send({ type: 'set_username', username });
    }).catch(() => {
      UI.showNotification('无法连接到服务器');
    });
  },

  showLobby() {
    this.view = 'lobby';
    document.getElementById('menu-view').classList.add('hidden');
    document.getElementById('lobby-view').classList.remove('hidden');
    document.getElementById('room-view').classList.add('hidden');
    document.getElementById('game-view').classList.add('hidden');
    document.getElementById('online-setup').classList.add('hidden');
    Network.send({ type: 'get_rooms' });
  },

  createRoom() {
    const roomName = document.getElementById('room-name').value.trim() || (Network.username + '的牌局');
    Network.send({ type: 'create_room', roomName });
  },

  showRoom(data) {
    this.view = 'room';
    document.getElementById('lobby-view').classList.add('hidden');
    document.getElementById('room-view').classList.remove('hidden');
    document.getElementById('room-code-display').textContent = data.roomCode;
  },

  renderRoomList(rooms) {
    const list = document.getElementById('room-list');
    if (!list) return;
    if (rooms.length === 0) {
      list.innerHTML = '<div class="room-empty">暂无房间，创建一个吧</div>';
      return;
    }
    list.innerHTML = rooms.map(r => `
      <div class="room-entry">
        <div class="room-entry-info">
          <span class="room-entry-name">${r.roomName}</span>
          <span class="room-entry-meta">${r.playerCount}/${r.maxPlayers}人 · 盲注 ${r.smallBlind}/${r.bigBlind} · ${r.gameStarted ? '游戏中' : '等待中'}</span>
        </div>
        <button class="room-entry-btn" data-code="${r.roomCode}" ${r.gameStarted ? 'disabled' : ''}>
          ${r.gameStarted ? '观战' : '加入'}
        </button>
      </div>
    `).join('');

    list.querySelectorAll('.room-entry-btn').forEach(btn => {
      btn.onclick = () => {
        const code = btn.dataset.code;
        if (code && !btn.disabled) {
          Network.send({ type: 'join_room', roomCode: code });
        }
      };
    });
  },

  sendChat() {
    const input = document.getElementById('chat-input');
    const msg = input.value.trim();
    if (msg) {
      Network.send({ type: 'chat', message: msg });
      this.addChatMessage(Network.username, msg);
      input.value = '';
    }
  },

  addChatMessage(username, message) {
    const box = document.getElementById('chat-messages');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'chat-msg';
    el.innerHTML = `<span class="chat-user">${username}:</span> ${message}`;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
  }
};
