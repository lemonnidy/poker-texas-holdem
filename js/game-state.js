// 德州扑克 — 游戏状态机

class GameState {
  constructor(config) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.phase = PHASE.WAITING;
    this.handNumber = 0;
    this.players = [];
    this.dealerIndex = -1;
    this.communityCards = [];
    this.pot = 0;
    this.sidePots = [];
    this.currentPlayerIndex = -1;
    this.currentBet = 0;       // 本轮当前最高下注
    this.minRaise = this.config.bigBlind;
    this.deck = [];
    this.burntCards = [];
    this.handHistory = [];
    this.lastAction = null;    // { playerIndex, action, amount }
  }

  initPlayers(humanName, opponentCount) {
    this.players = [];
    // 玩家在座位0
    this.players.push({
      name: humanName || '你',
      chips: this.config.startingChips,
      holeCards: [],
      betThisRound: 0,
      totalBetThisHand: 0,
      folded: false,
      isAllIn: false,
      isHuman: true,
      seatIndex: 0,
      personality: null,
      isEliminated: false,
      hasActedThisRound: false,
    });
    const aiNames = ['老陈', '小明', '大王', '小李', '阿杰', '老周', '胖虎', '阿坤'];
    const aiAvatars = ['🦊', '🐯', '🐲', '🐻', '🦅', '🦈', '🐺', '🦁'];
    const personalities = Object.values(AI_PERSONALITY);
    for (let i = 0; i < opponentCount; i++) {
      this.players.push({
        name: aiNames[i % aiNames.length],
        chips: this.config.startingChips,
        holeCards: [],
        betThisRound: 0,
        totalBetThisHand: 0,
        folded: false,
        isAllIn: false,
        isHuman: false,
        seatIndex: i + 1,
        personality: personalities[Math.floor(Math.random() * personalities.length)],
        isEliminated: false,
        avatar: aiAvatars[i % aiAvatars.length],
      });
    }
  }

  activePlayers() {
    return this.players.filter(p => !p.isEliminated && !p.folded);
  }

  nonEliminatedPlayers() {
    return this.players.filter(p => !p.isEliminated);
  }

  currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  advanceDealer() {
    const active = this.nonEliminatedPlayers();
    if (active.length === 0) return;
    const currentDealerSeat = this.dealerIndex >= 0 ? this.players[this.dealerIndex].seatIndex : -1;
    // 按座位顺序找下一个
    const sorted = [...active].sort((a, b) => a.seatIndex - b.seatIndex);
    let next = sorted[0];
    for (const p of sorted) {
      if (p.seatIndex > currentDealerSeat) { next = p; break; }
    }
    this.dealerIndex = this.players.indexOf(next);
  }

  // 从指定座位顺时针找下一个应行动的玩家
  nextToAct(afterSeat) {
    const candidates = this.players.filter(p => !p.folded && !p.isAllIn && !p.isEliminated);
    if (candidates.length === 0) return -1;
    const sorted = [...candidates].sort((a, b) => a.seatIndex - b.seatIndex);
    for (const p of sorted) {
      if (p.seatIndex > afterSeat) return this.players.indexOf(p);
    }
    return this.players.indexOf(sorted[0]);
  }

  bettingRoundComplete() {
    const active = this.players.filter(p => !p.folded && !p.isAllIn && !p.isEliminated);
    if (active.length <= 1) return true;
    // 所有人都已行动且下注一致
    const allActed = active.every(p => p.hasActedThisRound);
    const allEqual = active.every(p => p.betThisRound === this.currentBet);
    return allActed && allEqual;
  }

  // 到大盲左边的人（或者如果只剩两人，小盲先行动 post-flop）
  firstToActAfterDealer() {
    const sbSeat = this.players[this.smallBlindIndex()]?.seatIndex;
    const bbSeat = this.players[this.bigBlindIndex()]?.seatIndex;
    // 翻前 UTG = BB+1
    const after = bbSeat !== undefined ? bbSeat : (sbSeat !== undefined ? sbSeat : this.players[this.dealerIndex]?.seatIndex);
    return this.nextToAct(after);
  }

  smallBlindIndex() {
    return this.nextNonEliminated(this.dealerIndex);
  }

  bigBlindIndex() {
    const sb = this.smallBlindIndex();
    return sb >= 0 ? this.nextNonEliminated(sb) : -1;
  }

  nextNonEliminated(fromIndex) {
    const sorted = this.nonEliminatedPlayers().sort((a, b) => a.seatIndex - b.seatIndex);
    const fromSeat = this.players[fromIndex]?.seatIndex ?? -1;
    for (const p of sorted) {
      if (p.seatIndex > fromSeat) return this.players.indexOf(p);
    }
    return sorted.length > 0 ? this.players.indexOf(sorted[0]) : -1;
  }
}
