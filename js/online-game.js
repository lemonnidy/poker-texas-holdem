// 德州扑克 — 在线对战控制器（接收服务器状态，本地渲染）

const OnlineGameController = {
  state: null,
  myIndex: -1,
  myHoleCards: [],

  updateFromServer(serverState) {
    this.state = serverState;
    this.myIndex = serverState.myIndex;
    this.myHoleCards = serverState.myHoleCards || [];

    // 转换为本地 UI 可用的状态格式
    const uiState = this._toUIState();
    UI.renderAll(uiState);
    UI.renderChipsDisplay();

    // 更新房间内玩家列表
    this.updateRoomPlayers(serverState);
  },

  onMyTurn(validActions) {
    const container = document.getElementById('controls');
    container.innerHTML = '';

    const btnContainer = document.createElement('div');
    btnContainer.className = 'action-buttons';

    for (const a of validActions) {
      const btn = document.createElement('button');
      btn.className = 'action-btn';
      switch (a.action) {
        case 0: btn.classList.add('btn-fold'); break;   // FOLD
        case 1: btn.classList.add('btn-check'); break;   // CHECK
        case 2: btn.classList.add('btn-call'); break;    // CALL
        case 3: btn.classList.add('btn-raise'); break;   // RAISE
        case 4: btn.classList.add('btn-all_in'); break;  // ALL_IN
      }
      btn.textContent = a.label;

      btn.onclick = () => {
        if (a.action === 3) { // RAISE
          UI.showRaiseSlider({ minAmount: a.minAmount || 0, maxAmount: a.maxAmount || 0 }, (amount) => {
            Network.send({ type: 'player_action', action: 3, amount });
          });
        } else {
          Network.send({ type: 'player_action', action: a.action });
        }
      };
      btnContainer.appendChild(btn);
    }

    container.appendChild(btnContainer);
  },

  updateRoomPlayers(serverState) {
    const list = document.getElementById('room-player-list');
    if (!list) return;
    list.innerHTML = serverState.players.map(p => `
      <div class="room-player ${p.isAllIn ? 'allin' : ''} ${p.folded ? 'folded' : ''}">
        <span class="rp-avatar">${p.isHuman ? '😎' : '🤖'}</span>
        <span class="rp-name">${p.username}</span>
        <span class="rp-chips">$${p.chips.toLocaleString()}</span>
        ${p.folded ? '<span class="rp-status">已弃牌</span>' : ''}
        ${p.isAllIn ? '<span class="rp-status allin">ALL IN</span>' : ''}
        ${p.isDisconnected ? '<span class="rp-status dc">离线</span>' : ''}
      </div>
    `).join('');
  },

  _toUIState() {
    const s = this.state;
    if (!s) return { players: [], communityCards: [], pot: 0, phase: 0, currentPlayerIndex: -1 };

    const players = s.players.map((p, i) => ({
      name: p.username,
      chips: p.chips,
      holeCards: i === this.myIndex ? this.myHoleCards : (s.phase >= 5 ? p.showCards : []),
      betThisRound: p.betThisRound,
      folded: p.folded,
      isAllIn: p.isAllIn,
      isHuman: i === this.myIndex,
      isEliminated: false,
      seatIndex: p.seatIndex,
      personality: null,
      hasActedThisRound: true,
      avatar: i === this.myIndex ? '😎' : '🤖',
    }));

    return {
      phase: s.phase,
      handNumber: s.handNumber,
      players,
      dealerIndex: s.dealerIndex,
      communityCards: s.communityCards,
      pot: s.pot,
      currentPlayerIndex: s.currentPlayerIndex,
      currentBet: s.currentBet,
      config: s.config,
    };
  }
};

// 单人模式控制器（保留原有逻辑）
const SinglePlayerController = {
  init() {
    window.gameController = GameController;
    GameController.init();
  }
};
