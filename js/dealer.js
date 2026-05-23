// 德州扑克 — 发牌与下注逻辑

class Dealer {
  constructor(state) {
    this.state = state;
  }

  startNewHand() {
    const s = this.state;
    s.phase = PHASE.PREFLOP;
    s.handNumber++;
    s.communityCards = [];
    s.pot = 0;
    s.sidePots = [];
    s.currentBet = 0;
    s.minRaise = s.config.bigBlind;
    s.burntCards = [];
    s.lastAction = null;

    // 重置玩家状态
    for (const p of s.players) {
      p.holeCards = [];
      p.betThisRound = 0;
      p.totalBetThisHand = 0;
      p.folded = false;
      p.isAllIn = false;
      p.hasActedThisRound = false;
    }

    s.advanceDealer();
    // 洗牌发牌
    s.deck = shuffle(createDeck());
    for (const p of s.nonEliminatedPlayers()) {
      p.holeCards = [s.deck.pop(), s.deck.pop()];
    }

    // 收盲注
    const sbIdx = s.smallBlindIndex();
    const bbIdx = s.bigBlindIndex();
    if (sbIdx >= 0) {
      this.forceBet(sbIdx, Math.min(s.config.smallBlind, s.players[sbIdx].chips));
    }
    if (bbIdx >= 0) {
      const bbAmt = Math.min(s.config.bigBlind, s.players[bbIdx].chips);
      this.forceBet(bbIdx, bbAmt);
      s.currentBet = bbAmt;
      s.minRaise = bbAmt;
    }

    // 翻前第一个行动的是BB+1 (UTG)
    const utg = s.firstToActAfterDealer();
    s.currentPlayerIndex = utg;
  }

  forceBet(playerIndex, amount) {
    const p = this.state.players[playerIndex];
    const actual = Math.min(amount, p.chips);
    p.chips -= actual;
    p.betThisRound = actual;
    p.totalBetThisHand = actual;
    if (p.chips === 0) p.isAllIn = true;
  }

  applyAction(playerIndex, action, amount) {
    const s = this.state;
    const p = s.players[playerIndex];
    s.lastAction = { playerIndex, action, amount };

    switch (action) {
      case ACTION.FOLD:
        p.folded = true;
        p.hasActedThisRound = true;
        break;
      case ACTION.CHECK:
        p.hasActedThisRound = true;
        break;
      case ACTION.CALL: {
        const toCall = s.currentBet - p.betThisRound;
        const actual = Math.min(toCall, p.chips);
        p.chips -= actual;
        p.betThisRound += actual;
        p.totalBetThisHand += actual;
        if (p.chips === 0) p.isAllIn = true;
        p.hasActedThisRound = true;
        break;
      }
      case ACTION.RAISE: {
        const toCall = s.currentBet - p.betThisRound;
        const total = toCall + amount;
        const actual = Math.min(total, p.chips);
        p.chips -= actual;
        p.betThisRound += actual;
        p.totalBetThisHand += actual;
        s.currentBet = p.betThisRound;
        s.minRaise = amount;
        if (p.chips === 0) p.isAllIn = true;
        // 重置其他人的 hasActedThisRound（加注后其他人需要重新行动）
        for (const other of s.players) {
          if (other !== p && !other.folded && !other.isAllIn && !other.isEliminated) {
            other.hasActedThisRound = false;
          }
        }
        p.hasActedThisRound = true;
        break;
      }
      case ACTION.ALL_IN: {
        const actual = p.chips;
        if (actual <= 0) {
          p.hasActedThisRound = true;
          break;
        }
        const toCall = s.currentBet - p.betThisRound;
        p.chips = 0;
        p.betThisRound += actual;
        p.totalBetThisHand += actual;
        p.isAllIn = true;
        p.hasActedThisRound = true;
        if (p.betThisRound > s.currentBet) {
          s.currentBet = p.betThisRound;
          s.minRaise = p.betThisRound - (s.currentBet - actual);
          for (const other of s.players) {
            if (other !== p && !other.folded && !other.isAllIn && !other.isEliminated) {
              other.hasActedThisRound = false;
            }
          }
        }
        break;
      }
    }
  }

  collectBetsIntoPot() {
    const s = this.state;
    for (const p of s.players) {
      s.pot += p.betThisRound;
      p.betThisRound = 0;
    }
  }

  advancePhase() {
    const s = this.state;
    this.collectBetsIntoPot();
    // 重置回合下注
    s.currentBet = 0;
    for (const p of s.players) p.hasActedThisRound = false;

    switch (s.phase) {
      case PHASE.PREFLOP:
        s.burntCards.push(s.deck.pop());
        s.communityCards.push(s.deck.pop(), s.deck.pop(), s.deck.pop());
        s.phase = PHASE.FLOP;
        break;
      case PHASE.FLOP:
        s.burntCards.push(s.deck.pop());
        s.communityCards.push(s.deck.pop());
        s.phase = PHASE.TURN;
        break;
      case PHASE.TURN:
        s.burntCards.push(s.deck.pop());
        s.communityCards.push(s.deck.pop());
        s.phase = PHASE.RIVER;
        break;
      case PHASE.RIVER:
        s.phase = PHASE.SHOWDOWN;
        return; // 不发牌，进入摊牌
    }

    // 翻后从庄家顺时针下一位（即小盲）开始行动
    const dealerSeat = s.players[s.dealerIndex].seatIndex;
    s.currentPlayerIndex = s.nextToAct(dealerSeat);
  }

  calculateSidePots() {
    const s = this.state;
    const active = s.players.filter(p => !p.folded && !p.isEliminated && p.totalBetThisHand > 0);
    if (active.length <= 1) {
      // 所有人都弃牌了，或者只有一个人下注
      s.sidePots = [{ amount: s.pot, eligibleIndices: s.players.filter(p => !p.folded && !p.isEliminated).map(p => s.players.indexOf(p)) }];
      return;
    }

    const betAmounts = [...new Set(active.map(p => p.totalBetThisHand))].sort((a, b) => a - b);
    s.sidePots = [];
    let prevAmount = 0;

    for (const betAmount of betAmounts) {
      const eligible = s.players.filter(p => !p.folded && !p.isEliminated && p.totalBetThisHand >= betAmount);
      const contributed = betAmount - prevAmount;
      const potSlice = contributed * eligible.length;
      if (potSlice > 0) {
        s.sidePots.push({
          amount: potSlice,
          eligibleIndices: eligible.map(p => s.players.indexOf(p)),
        });
      }
      prevAmount = betAmount;
    }

    // 底池中可能还有未下注的部分（已弃牌玩家的钱）
    const totalInPots = s.sidePots.reduce((sum, sp) => sum + sp.amount, 0);
    if (totalInPots < s.pot) {
      const remainder = s.pot - totalInPots;
      s.sidePots.push({
        amount: remainder,
        eligibleIndices: s.players.filter(p => !p.folded && !p.isEliminated).map(p => s.players.indexOf(p)),
      });
    }
  }

  resolveShowdown() {
    const s = this.state;
    this.collectBetsIntoPot(); // 收集最后一轮下注
    const nonFolded = s.players.filter(p => !p.folded && !p.isEliminated);

    // 只有一人未弃牌，直接获胜
    if (nonFolded.length === 1) {
      const winner = nonFolded[0];
      winner.chips += s.pot;
      return { winners: [{ playerIndex: s.players.indexOf(winner), hand: null, reason: '对手弃牌' }], pot: s.pot };
    }

    this.calculateSidePots();
    const results = [];

    for (const sidePot of s.sidePots) {
      if (sidePot.eligibleIndices.length === 0) continue;
      // 评估每位合格玩家的手牌
      let bestScore = -1;
      let bestPlayers = [];

      for (const idx of sidePot.eligibleIndices) {
        const p = s.players[idx];
        const hand = evaluateHand(p.holeCards, s.communityCards);
        if (hand.score > bestScore) {
          bestScore = hand.score;
          bestPlayers = [{ idx, hand }];
        } else if (hand.score === bestScore) {
          bestPlayers.push({ idx, hand });
        }
      }

      const splitAmount = Math.floor(sidePot.amount / bestPlayers.length);
      let remainder = sidePot.amount - splitAmount * bestPlayers.length;
      for (const { idx, hand } of bestPlayers) {
        const extra = remainder > 0 ? 1 : 0;
        remainder--;
        s.players[idx].chips += splitAmount + extra;
        const resultEntry = results.find(r => r.playerIndex === idx);
        if (resultEntry) {
          resultEntry.amount += splitAmount + extra;
        } else {
          results.push({ playerIndex: idx, hand, amount: splitAmount + extra });
        }
      }
    }

    return { winners: results, pot: s.pot };
  }

  shouldIncreaseBlinds() {
    const s = this.state;
    return s.handNumber > 0 && s.handNumber % s.config.blindInterval === 0;
  }

  increaseBlinds() {
    const s = this.state;
    s.config.smallBlind = Math.floor(s.config.smallBlind * s.config.blindMultiplier);
    s.config.bigBlind = s.config.smallBlind * 2;
  }

  // 获取玩家可用的操作
  getAvailableActions(playerIndex) {
    const s = this.state;
    const p = s.players[playerIndex];
    if (!p || p.folded || p.isAllIn || p.isEliminated) return [];

    const toCall = s.currentBet - p.betThisRound;
    const canRaise = p.chips > toCall;
    const minRaiseAmount = toCall > 0
      ? Math.max(s.minRaise, s.currentBet * 2 - p.betThisRound)
      : s.config.bigBlind;

    const actions = [];
    actions.push({ action: ACTION.FOLD, label: '弃牌', enabled: true });

    if (toCall === 0) {
      actions.push({ action: ACTION.CHECK, label: '过牌', enabled: true });
      if (canRaise) {
        actions.push({ action: ACTION.RAISE, label: '下注', enabled: true, minAmount: minRaiseAmount, maxAmount: p.chips });
      }
    } else {
      actions.push({ action: ACTION.CALL, label: `跟注 ${toCall}`, enabled: p.chips >= toCall || true });
      if (canRaise) {
        actions.push({ action: ACTION.RAISE, label: '加注', enabled: true, minAmount: Math.min(minRaiseAmount, p.chips), maxAmount: p.chips });
      }
    }

    if (p.chips > 0) {
      actions.push({ action: ACTION.ALL_IN, label: `All-in (${p.chips})`, enabled: true });
    }

    return actions;
  }
}
