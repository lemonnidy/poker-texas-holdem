// 德州扑克 — 主控制器

const GameController = {
  state: null,
  dealer: null,
  aiTimer: null,

  init() {
    Economy.init();
    Shop.init();
    Ads.init();

    const settings = Storage.loadSettings();
    this.state = new GameState({ opponentCount: settings.opponentCount });
    this.state.initPlayers('你', settings.opponentCount);
    this.dealer = new Dealer(this.state);

    const savedChips = Economy.getChips();
    const human = this.state.players.find(p => p.isHuman);
    if (human && savedChips !== DEFAULT_CONFIG.startingChips) {
      human.chips = Math.max(0, savedChips);
    }

    this.setupEventListeners();
    UI.renderAll(this.state);
    UI.showDailyBonus();

    setTimeout(() => this.startHand(), 1000);
  },

  setupEventListeners() {
    document.getElementById('btn-shop').onclick = () => UI.showShop();
    document.getElementById('btn-gems').onclick = () => UI.showGemShop();
    document.getElementById('btn-close-shop')?.addEventListener('click', () => UI.hideShop());
    document.getElementById('btn-close-gemshop')?.addEventListener('click', () => UI.hideGemShop());

    document.querySelectorAll('.shop-tab').forEach(tab => {
      tab.onclick = () => {
        document.querySelectorAll('.shop-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        UI.renderShopTab(tab.dataset.tab);
      };
    });
  },

  startHand() {
    if (this.state.nonEliminatedPlayers().length < 2) {
      UI.showNotification('游戏结束! 你是最后的赢家!');
      return;
    }
    this.dealer.startNewHand();
    UI.renderAll(this.state);
    UI.showPhaseAnnouncement(PHASE.PREFLOP);
    this.continueTurn();
  },

  continueTurn() {
    const s = this.state;
    const nonFolded = s.players.filter(p => !p.folded && !p.isEliminated);
    if (nonFolded.length === 1) {
      const winner = nonFolded[0];
      winner.chips += s.pot;
      const result = { winners: [{ playerIndex: s.players.indexOf(winner), amount: s.pot, reason: '对手弃牌' }], pot: s.pot };
      s.phase = PHASE.HAND_END;
      UI.renderAll(s);
      UI.showHandResult(result);
      if (winner.isHuman) Economy.recordHand(true);
      this.scheduleNextHand();
      return;
    }

    if (s.bettingRoundComplete()) {
      if (s.phase === PHASE.RIVER) {
        s.phase = PHASE.SHOWDOWN;
        this.resolveAndShow();
        return;
      }
      this.dealer.advancePhase();
      UI.renderAll(s);
      UI.showPhaseAnnouncement(s.phase);
      if (s.phase === PHASE.SHOWDOWN) {
        this.resolveAndShow();
        return;
      }
    }

    UI.renderAll(s);

    const current = s.currentPlayer();
    if (!current) return;

    if (current.isHuman) {
      // 等待玩家操作
    } else {
      this.aiTimer = setTimeout(() => {
        this.doAiTurn();
      }, 600 + Math.random() * 800);
    }
  },

  advanceToNextPlayer(afterPlayerIndex) {
    const s = this.state;
    const afterSeat = s.players[afterPlayerIndex]?.seatIndex ?? -1;
    s.currentPlayerIndex = s.nextToAct(afterSeat);
    if (s.currentPlayerIndex < 0) s.currentPlayerIndex = s.nextToAct(-1);
  },

  doAiTurn() {
    const s = this.state;
    const playerIdx = s.currentPlayerIndex;
    const player = s.players[playerIdx];
    if (!player || player.isHuman || player.folded || player.isAllIn) return;

    const decision = makeAiDecision(s, playerIdx);
    this.processAction(playerIdx, decision.action, decision.amount);
  },

  processHumanAction(action, amount) {
    const s = this.state;
    const human = s.players.find(p => p.isHuman);
    if (!human) return;
    const idx = s.players.indexOf(human);
    // 验证这是玩家的回合
    if (s.currentPlayerIndex !== idx) return;
    this.processAction(idx, action, amount);
  },

  processAction(playerIndex, action, amount) {
    const s = this.state;
    this.dealer.applyAction(playerIndex, action, amount);
    UI.renderAll(s);
    this.advanceToNextPlayer(playerIndex);
    this.continueTurn();
  },

  resolveAndShow() {
    const s = this.state;
    const result = this.dealer.resolveShowdown();
    s.phase = PHASE.HAND_END;
    UI.renderAll(s);
    UI.showHandResult(result);
    const human = s.players.find(p => p.isHuman);
    const humanWon = result.winners.some(w => w.playerIndex === s.players.indexOf(human));
    Economy.recordHand(humanWon);
    Economy.state.chips = human.chips;
    Economy.save();
    this.scheduleNextHand();
  },

  scheduleNextHand() {
    const s = this.state;
    for (const p of s.players) {
      if (p.chips <= 0 && !p.isEliminated) {
        p.isEliminated = true;
        if (p.isHuman) {
          UI.showNotification('筹码不足! 请购买筹码继续游戏');
          p.isEliminated = false;
          p.chips = 1000;
          Economy.addChips(1000, 'free_refill');
        } else {
          UI.showNotification(`${p.name} 被淘汰!`);
        }
      }
    }

    if (this.dealer.shouldIncreaseBlinds()) {
      this.dealer.increaseBlinds();
      UI.showNotification(`盲注提升! 小盲 $${s.config.smallBlind} / 大盲 $${s.config.bigBlind}`);
    }

    setTimeout(() => this.startHand(), 3000);
  },

  buyGemPack(packId) {
    const pack = GEM_PACKS.find(p => p.id === packId);
    if (!pack) return;
    Economy.addGems(pack.gems);
    if (pack.chips > 0) Economy.addChips(pack.chips, 'gem_pack_bonus');
    UI.renderChipsDisplay();
    UI.hideGemShop();
    UI.showNotification(`获得 ${pack.gems} 宝石!`);
  },

  watchAd() {
    Ads.showRewardedAd(() => {
      Economy.addGems(50);
      UI.renderChipsDisplay();
      UI.hideGemShop();
      UI.showNotification('获得 50 宝石!');
    });
  }
};

window.gameController = GameController;
