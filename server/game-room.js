// 游戏房间 — 管理一局多人德州扑克

const { PHASE, ACTION, cardRank, cardSuit, createDeck, shuffle, evaluateHand } = require('./game-logic');

const AI_PERSONALITY = { vpip: 0.25, aggression: 0.5, bluffFreq: 0.05 };

class GameRoom {
  constructor(roomCode, config) {
    this.roomCode = roomCode;
    this.roomName = config.roomName || '牌局';
    this.maxPlayers = config.maxPlayers || 6;
    this.config = {
      startingChips: config.startingChips || 10000,
      smallBlind: config.smallBlind || 50,
      bigBlind: config.bigBlind || 100,
    };
    // players = [{ id, username, seatIndex, chips, holeCards, betThisRound, totalBetThisHand, folded, isAllIn, isHuman, ready, ws }]
    this.players = [];
    this.phase = PHASE.WAITING;
    this.handNumber = 0;
    this.dealerIndex = -1;
    this.communityCards = [];
    this.pot = 0;
    this.sidePots = [];
    this.currentPlayerIndex = -1;
    this.currentBet = 0;
    this.minRaise = this.config.bigBlind;
    this.deck = [];
    this.burntCards = [];
    this.aiTimer = null;
    this.gameStarted = false;
  }

  // === 玩家管理 ===
  addPlayer(id, username, ws) {
    if (this.players.length >= this.maxPlayers) return { error: '房间已满' };
    if (this.gameStarted) return { error: '游戏已开始' };
    if (this.players.find(p => p.id === id)) return { error: '你已在房间中' };
    const seatIndex = this._findEmptySeat();
    this.players.push({
      id, username, seatIndex,
      chips: this.config.startingChips, holeCards: [],
      betThisRound: 0, totalBetThisHand: 0,
      folded: false, isAllIn: false, isHuman: true,
      ready: false, ws,
      isDisconnected: false,
    });
    return { success: true, seatIndex, playerCount: this.players.length };
  }

  removePlayer(id) {
    const idx = this.players.findIndex(p => p.id === id);
    if (idx < 0) return;
    const p = this.players[idx];
    if (this.gameStarted && !p.folded) {
      // 游戏中退出 → 标记断开，AI 接管
      p.isDisconnected = true;
      p.isHuman = false;
      this.broadcast({ type: 'player_disconnected', username: p.username });
      if (this.currentPlayerIndex === idx && this.phase < PHASE.SHOWDOWN) {
        this._doAiTurn(idx);
      }
    } else {
      this.players.splice(idx, 1);
      // 重新分配座位
      this.players.forEach((pl, i) => { pl.seatIndex = i; });
      this.broadcast({ type: 'player_left', username: p.username });
    }
  }

  setReady(id) {
    const p = this.players.find(p => p.id === id);
    if (!p) return;
    p.ready = true;
    this.broadcast({ type: 'player_ready', username: p.username });
    if (this.players.every(p => p.ready) && this.players.length >= 2) {
      this.startGame();
    }
  }

  _findEmptySeat() {
    const taken = new Set(this.players.map(p => p.seatIndex));
    for (let i = 0; i < this.maxPlayers; i++) {
      if (!taken.has(i)) return i;
    }
    return this.players.length;
  }

  // === 游戏流程 ===
  startGame() {
    this.gameStarted = true;
    this.handNumber = 0;
    this.dealerIndex = -1;
    this.broadcast({ type: 'game_started' });
    this._startNewHand();
  }

  _startNewHand() {
    this.handNumber++;
    this.communityCards = [];
    this.pot = 0;
    this.sidePots = [];
    this.currentBet = 0;
    this.minRaise = this.config.bigBlind;
    this.burntCards = [];
    this.phase = PHASE.PREFLOP;

    for (const p of this.players) {
      p.holeCards = []; p.betThisRound = 0; p.totalBetThisHand = 0;
      p.folded = false; p.isAllIn = false; p.hasActedThisRound = false;
    }

    // 庄家轮转
    this.dealerIndex = this._nextActive(this.dealerIndex);

    // 洗牌发牌
    this.deck = shuffle(createDeck());
    for (const p of this.players) {
      if (!p.isDisconnected) p.holeCards = [this.deck.pop(), this.deck.pop()];
    }

    // 盲注
    const sbIdx = this._smallBlindIndex();
    const bbIdx = this._bigBlindIndex();
    if (sbIdx >= 0) this._forceBet(sbIdx, Math.min(this.config.smallBlind, this.players[sbIdx].chips));
    if (bbIdx >= 0) {
      const bbAmt = Math.min(this.config.bigBlind, this.players[bbIdx].chips);
      this._forceBet(bbIdx, bbAmt);
      this.currentBet = bbAmt;
    }

    this.currentPlayerIndex = this._firstToAct();
    this._syncState();
    this._nextTurn();
  }

  // === 玩家操作 ===
  handleAction(playerId, action, amount) {
    const idx = this.players.findIndex(p => p.id === playerId);
    if (idx !== this.currentPlayerIndex) return;
    if (this.phase >= PHASE.SHOWDOWN) return;

    const p = this.players[idx];
    const validActions = this._getValidActions(idx);

    // 验证操作合法
    if (!validActions.find(a => a.action === action)) return;

    this._applyAction(idx, action, amount);
    this._syncState();

    // 检查下注轮是否结束
    if (this._bettingRoundComplete()) {
      if (this.phase === PHASE.RIVER) {
        this._resolveShowdown();
        return;
      }
      this._advancePhase();
      this._syncState();
       if (this.phase === PHASE.SHOWDOWN) {
        this._resolveShowdown();
        return;
      }
    }

    this._advanceToNextPlayer(idx);
    this._nextTurn();
  }

  _nextTurn() {
    const p = this.players[this.currentPlayerIndex];
    if (!p || this.phase >= PHASE.SHOWDOWN) return;

    if (p.isHuman && !p.isDisconnected) {
      this._sendTo(p.id, {
        type: 'your_turn',
        validActions: this._getValidActions(this.currentPlayerIndex),
        state: this._getPublicState()
      });
    } else {
      // AI 或断开连接的玩家
      const delay = 500 + Math.random() * 600;
      this.aiTimer = setTimeout(() => this._doAiTurn(this.currentPlayerIndex), delay);
    }
  }

  _doAiTurn(playerIndex) {
    if (this.phase >= PHASE.SHOWDOWN) return;
    const p = this.players[playerIndex];
    if (!p || p.folded || p.isAllIn) return;
    const decision = this._aiDecide(playerIndex);
    this._applyAction(playerIndex, decision.action, decision.amount);
    this._syncState();

    if (this._bettingRoundComplete()) {
      if (this.phase === PHASE.RIVER) { this._resolveShowdown(); return; }
      this._advancePhase();
      this._syncState();
       if (this.phase === PHASE.SHOWDOWN) { this._resolveShowdown(); return; }
    }

    this._advanceToNextPlayer(playerIndex);
    this._nextTurn();
  }

  // === 下注逻辑 ===
  _forceBet(idx, amount) {
    const p = this.players[idx];
    p.chips -= amount;
    p.betThisRound = amount;
    p.totalBetThisHand = amount;
    if (p.chips === 0) p.isAllIn = true;
  }

  _applyAction(idx, action, amount) {
    const p = this.players[idx];
    this.broadcast({ type: 'player_action', username: p.username, action, amount });

    switch (action) {
      case ACTION.FOLD:
        p.folded = true; p.hasActedThisRound = true; break;
      case ACTION.CHECK:
        p.hasActedThisRound = true; break;
      case ACTION.CALL: {
        const toCall = Math.min(this.currentBet - p.betThisRound, p.chips);
        p.chips -= toCall; p.betThisRound += toCall; p.totalBetThisHand += toCall;
        if (p.chips === 0) p.isAllIn = true;
        p.hasActedThisRound = true; break;
      }
      case ACTION.RAISE: {
        const toCall = this.currentBet - p.betThisRound;
        const total = Math.min(toCall + (amount || this.minRaise), p.chips);
        p.chips -= total; p.betThisRound += total; p.totalBetThisHand += total;
        this.currentBet = p.betThisRound;
        if (p.chips === 0) p.isAllIn = true;
        for (const o of this.players) {
          if (o !== p && !o.folded && !o.isAllIn) o.hasActedThisRound = false;
        }
        p.hasActedThisRound = true; break;
      }
      case ACTION.ALL_IN: {
        const toCall = this.currentBet - p.betThisRound;
        p.betThisRound += p.chips; p.totalBetThisHand += p.chips;
        if (p.betThisRound > this.currentBet) {
          this.currentBet = p.betThisRound;
          for (const o of this.players) {
            if (o !== p && !o.folded && !o.isAllIn) o.hasActedThisRound = false;
          }
        }
        p.chips = 0; p.isAllIn = true; p.hasActedThisRound = true; break;
      }
    }
  }

  _collectBets() {
    for (const p of this.players) { this.pot += p.betThisRound; p.betThisRound = 0; }
  }

  _advancePhase() {
    this._collectBets();
    for (const p of this.players) p.hasActedThisRound = false;
    this.currentBet = 0;

    if (this.phase === PHASE.PREFLOP) {
      this.burntCards.push(this.deck.pop());
      this.communityCards.push(this.deck.pop(), this.deck.pop(), this.deck.pop());
      this.phase = PHASE.FLOP;
    } else if (this.phase === PHASE.FLOP) {
      this.burntCards.push(this.deck.pop());
      this.communityCards.push(this.deck.pop());
      this.phase = PHASE.TURN;
    } else if (this.phase === PHASE.TURN) {
      this.burntCards.push(this.deck.pop());
      this.communityCards.push(this.deck.pop());
      this.phase = PHASE.RIVER;
    } else if (this.phase === PHASE.RIVER) {
      this.phase = PHASE.SHOWDOWN;
      return;
    }

    const dealerSeat = this.players[this.dealerIndex].seatIndex;
    this.currentPlayerIndex = this._nextToAct(dealerSeat);
  }

  _resolveShowdown() {
    this._collectBets();
    this.phase = PHASE.SHOWDOWN;
    const nonFolded = this.players.filter(p => !p.folded);
    let result;

    if (nonFolded.length === 1) {
      const w = nonFolded[0];
      w.chips += this.pot;
      result = { winners: [{ username: w.username, amount: this.pot, reason: '对手弃牌' }], pot: this.pot };
    } else {
      this._calculateSidePots();
      const winners = [];
      for (const sp of this.sidePots) {
        let bestScore = -1, best = [];
        for (const idx of sp.eligibleIndices) {
          const p = this.players[idx];
          const hand = evaluateHand(p.holeCards, this.communityCards);
          if (hand.score > bestScore) { bestScore = hand.score; best = [{ idx, hand }]; }
          else if (hand.score === bestScore) { best.push({ idx, hand }); }
        }
        const split = Math.floor(sp.amount / best.length);
        let rem = sp.amount - split * best.length;
        for (const { idx, hand } of best) {
          const extra = rem > 0 ? 1 : 0; rem--;
          this.players[idx].chips += split + extra;
          winners.push({ username: this.players[idx].username, amount: split + extra, hand: hand.categoryName });
        }
      }
      result = { winners, pot: this.pot };
    }

    this.phase = PHASE.HAND_END;
    this.broadcast({ type: 'hand_result', ...result });
    this._syncState();

    // 淘汰 0 筹码玩家
    const eliminated = [];
    for (const p of this.players) {
      if (p.chips <= 0) {
        eliminated.push(p.username);
        p.isHuman = false; // AI 接管或移除
      }
    }
    if (eliminated.length > 0) this.broadcast({ type: 'players_eliminated', usernames: eliminated });

    // 3 秒后下一手
    setTimeout(() => {
      if (this.players.filter(p => p.isHuman && !p.isDisconnected).length < 2) {
        // 不够人，回到等待
        this.gameStarted = false;
        for (const p of this.players) { p.ready = false; }
        this.phase = PHASE.WAITING;
        this.broadcast({ type: 'game_paused', reason: '玩家不足' });
        this._syncState();
        return;
      }
      this._startNewHand();
    }, 3000);
  }

  _calculateSidePots() {
    const active = this.players.filter(p => !p.folded && p.totalBetThisHand > 0);
    if (active.length <= 1) {
      this.sidePots = [{ amount: this.pot, eligibleIndices: this.players.filter(p => !p.folded).map((_, i) => i) }];
      return;
    }
    const betAmounts = [...new Set(active.map(p => p.totalBetThisHand))].sort((a, b) => a - b);
    this.sidePots = [];
    let prev = 0;
    for (const ba of betAmounts) {
      const eligible = [];
      this.players.forEach((p, i) => { if (!p.folded && p.totalBetThisHand >= ba) eligible.push(i); });
      const slice = (ba - prev) * eligible.length;
      if (slice > 0) this.sidePots.push({ amount: slice, eligibleIndices: eligible });
      prev = ba;
    }
  }

  // === AI 决策 ===
  _aiDecide(idx) {
    const p = this.players[idx];
    const toCall = this.currentBet - p.betThisRound;
    const r1 = cardRank(p.holeCards[0]), r2 = cardRank(p.holeCards[1]);
    const suited = cardSuit(p.holeCards[0]) === cardSuit(p.holeCards[1]);
    const high = Math.max(r1, r2), low = Math.min(r1, r2);
    const gap = Math.max(0, high - low - 1);
    let strength;
    if (r1 === r2) strength = 0.5 + (r1 / 12) * 0.45;
    else if (suited) strength = 0.15 + (high/12)*0.3 + (low/12)*0.15 - gap*0.05;
    else strength = 0.05 + (high/12)*0.25 + (low/12)*0.1 - gap*0.05;
    strength = Math.max(0, Math.min(1, strength));

    const threshold = 0.3;
    if (strength < threshold && toCall > 0) {
      if (Math.random() < 0.05) return { action: ACTION.RAISE, amount: this.config.bigBlind * 3 };
      return { action: ACTION.FOLD };
    }
    if (toCall === 0) return strength > 0.5 ? { action: ACTION.RAISE, amount: this.config.bigBlind * 2 } : { action: ACTION.CHECK };
    if (strength > 0.6 && Math.random() < 0.4) return { action: ACTION.RAISE, amount: Math.floor(this.currentBet * (2.5 + strength * 1.5)) };
    return { action: ACTION.CALL };
  }

  // === 座位/行动顺序 ===
  _nextActive(fromIdx) {
    for (let i = 1; i <= this.players.length; i++) {
      const idx = (fromIdx + i) % this.players.length;
      if (!this.players[idx].isDisconnected) return idx;
    }
    return (fromIdx + 1) % this.players.length;
  }

  _smallBlindIndex() { return this._nextActive(this.dealerIndex); }
  _bigBlindIndex() { return this._nextActive(this._smallBlindIndex()); }

  _firstToAct() {
    const bb = this._bigBlindIndex();
    return this._nextActive(bb >= 0 ? bb : this.dealerIndex);
  }

  _nextToAct(afterSeat) {
    const sorted = this.players
      .map((p, i) => ({ ...p, idx: i }))
      .filter(p => !p.folded && !p.isAllIn && !p.isDisconnected)
      .sort((a, b) => a.seatIndex - b.seatIndex);
    for (const p of sorted) { if (p.seatIndex > afterSeat) return p.idx; }
    return sorted.length > 0 ? sorted[0].idx : -1;
  }

  _advanceToNextPlayer(afterIdx) {
    const afterSeat = this.players[afterIdx]?.seatIndex ?? -1;
    this.currentPlayerIndex = this._nextToAct(afterSeat);
    if (this.currentPlayerIndex < 0) this.currentPlayerIndex = this._nextToAct(-1);
  }

  _bettingRoundComplete() {
    const active = this.players.filter(p => !p.folded && !p.isAllIn && !p.isDisconnected);
    if (active.length <= 1) return true;
    return active.every(p => p.hasActedThisRound && p.betThisRound === this.currentBet);
  }

  _getValidActions(idx) {
    const p = this.players[idx];
    if (!p || p.folded || p.isAllIn) return [];
    const toCall = this.currentBet - p.betThisRound;
    const actions = [];
    actions.push({ action: ACTION.FOLD, label: '弃牌' });
    if (toCall === 0) {
      actions.push({ action: ACTION.CHECK, label: '过牌' });
      if (p.chips > 0) actions.push({ action: ACTION.RAISE, label: '下注', minAmount: this.config.bigBlind, maxAmount: p.chips });
    } else {
      actions.push({ action: ACTION.CALL, label: `跟注 ${Math.min(toCall, p.chips)}`, callAmount: Math.min(toCall, p.chips) });
      if (p.chips > toCall) actions.push({ action: ACTION.RAISE, label: '加注', minAmount: Math.max(this.minRaise, this.currentBet * 2 - p.betThisRound), maxAmount: p.chips });
    }
    if (p.chips > 0) actions.push({ action: ACTION.ALL_IN, label: `All-in (${p.chips})` });
    return actions;
  }

  // === 状态同步 ===
  _getPublicState() {
    return {
      phase: this.phase,
      handNumber: this.handNumber,
      players: this.players.map(p => ({
        username: p.username,
        seatIndex: p.seatIndex,
        chips: p.chips,
        betThisRound: p.betThisRound,
        folded: p.folded,
        isAllIn: p.isAllIn,
        isHuman: p.isHuman && !p.isDisconnected,
        isDisconnected: p.isDisconnected,
        holeCards: (p.isHuman && !p.isDisconnected && this.phase < PHASE.SHOWDOWN) ? p.holeCards : [],
        showCards: this.phase >= PHASE.SHOWDOWN ? p.holeCards : [],
      })),
      communityCards: this.communityCards,
      pot: this.pot,
      dealerIndex: this.dealerIndex,
      currentPlayerIndex: this.currentPlayerIndex,
      currentBet: this.currentBet,
      config: this.config,
    };
  }

  _syncState() {
    const state = this._getPublicState();
    for (const p of this.players) {
      if (p.isHuman && !p.isDisconnected && p.ws) {
        // 发送各自的手牌
        const myState = { ...state, myHoleCards: p.holeCards, myIndex: this.players.indexOf(p) };
        this._sendTo(p.id, { type: 'game_update', state: myState });
      }
    }
  }

  _sendTo(playerId, msg) {
    const p = this.players.find(p => p.id === playerId);
    if (p && p.ws && p.ws.readyState === 1) {
      p.ws.send(JSON.stringify(msg));
    }
  }

  broadcast(msg) {
    const data = JSON.stringify(msg);
    for (const p of this.players) {
      if (p.isHuman && !p.isDisconnected && p.ws && p.ws.readyState === 1) {
        p.ws.send(data);
      }
    }
  }

  toListEntry() {
    return {
      roomCode: this.roomCode,
      roomName: this.roomName,
      playerCount: this.players.length,
      maxPlayers: this.maxPlayers,
      gameStarted: this.gameStarted,
      smallBlind: this.config.smallBlind,
      bigBlind: this.config.bigBlind,
    };
  }
}

module.exports = GameRoom;
