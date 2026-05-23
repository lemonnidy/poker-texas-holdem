// 德州扑克 — AI 玩家决策

function preflopStrength(card1, card2) {
  const r1 = cardRank(card1), r2 = cardRank(card2);
  const suited = cardSuit(card1) === cardSuit(card2);
  const high = Math.max(r1, r2), low = Math.min(r1, r2);
  const gap = Math.max(0, high - low - 1);
  let strength;
  if (r1 === r2) {
    strength = 0.5 + (r1 / 12) * 0.45;
  } else if (suited) {
    strength = 0.15 + (high / 12) * 0.3 + (low / 12) * 0.15 - gap * 0.05;
  } else {
    strength = 0.05 + (high / 12) * 0.25 + (low / 12) * 0.1 - gap * 0.05;
  }
  return Math.max(0, Math.min(1, strength));
}

function estimateOuts(holeCards, communityCards) {
  if (communityCards.length < 3) return 0;
  const seen = [...holeCards, ...communityCards];
  const suits = {};
  for (const c of seen) {
    const s = cardSuit(c);
    suits[s] = (suits[s] || 0) + 1;
  }

  let outs = 0;
  // 同花听牌
  const holeSuits = [cardSuit(holeCards[0]), cardSuit(holeCards[1])];
  for (const s of [0, 1, 2, 3]) {
    const suitedCards = seen.filter(c => cardSuit(c) === s).length;
    if (suitedCards === 4) outs += 9; // flush draw
  }

  // 简单的顺子听牌估算
  const ranks = seen.map(cardRank);
  const uniqueRanks = [...new Set(ranks)].sort((a, b) => a - b);
  // 检查两头顺 draw
  for (let i = 0; i <= uniqueRanks.length - 4; i++) {
    const window_ = uniqueRanks.slice(i, i + 4);
    if (window_[3] - window_[0] <= 4) outs += 8;
  }

  return Math.min(outs, 15); // cap
}

function postflopStrength(holeCards, communityCards) {
  const current = evaluateHand(holeCards, communityCards);
  if (!current) return 0.3;
  const categoryNorm = current.category / 8;
  const outs = estimateOuts(holeCards, communityCards);
  const cardsToCome = communityCards.length === 3 ? 2 : 1;
  const drawFactor = Math.min(outs * (cardsToCome === 2 ? 4 : 2) / 100, 0.4);
  return categoryNorm * 0.7 + drawFactor;
}

function makeAiDecision(state, playerIndex) {
  const player = state.players[playerIndex];
  const toCall = state.currentBet - player.betThisRound;
  const pers = player.personality || AI_PERSONALITY.TIGHT_AGGRESSIVE;
  const handStr = state.phase === PHASE.PREFLOP
    ? preflopStrength(player.holeCards[0], player.holeCards[1])
    : postflopStrength(player.holeCards, state.communityCards);

  // 位置加成：越晚行动手牌范围可以越宽
  const activeAfter = state.players.filter(p =>
    !p.folded && !p.isAllIn && !p.isEliminated && p.seatIndex > player.seatIndex
  ).length;
  const positionBonus = (1 - activeAfter / Math.max(1, state.nonEliminatedPlayers().length)) * 0.08;
  const adjusted = handStr + positionBonus;

  // VPIP 阈值
  const playThreshold = 0.25 + (1 - pers.vpip) * 0.35;
  if (adjusted < playThreshold && toCall > 0) {
    if (Math.random() < pers.bluffFreq && toCall > 0) {
      return makeAiRaise(state, playerIndex, adjusted);
    }
    return { action: ACTION.FOLD };
  }

  // 免费 check
  if (toCall === 0) {
    if (adjusted > 0.6 && Math.random() < pers.aggression) {
      return makeAiRaise(state, playerIndex, adjusted);
    }
    if (Math.random() < pers.bluffFreq * 0.5) {
      return makeAiRaise(state, playerIndex, adjusted);
    }
    return { action: ACTION.CHECK };
  }

  // 需要 call 或 raise
  const potOdds = state.pot > 0 ? toCall / (state.pot + toCall) : 0.5;

  if (adjusted > potOdds + 0.12 && Math.random() < pers.aggression) {
    return makeAiRaise(state, playerIndex, adjusted);
  }

  if (adjusted > potOdds - 0.05) {
    return { action: ACTION.CALL };
  }

  if (toCall <= state.config.bigBlind * 2 && adjusted > 0.15) {
    return { action: ACTION.CALL };
  }

  if (Math.random() < pers.bluffFreq * 0.3) {
    return { action: ACTION.CALL };
  }

  return { action: ACTION.FOLD };
}

function makeAiRaise(state, playerIndex, strength) {
  const player = state.players[playerIndex];
  const toCall = state.currentBet - player.betThisRound;
  const multiplier = 2.5 + strength * 2;
  let raiseAmt;
  if (state.currentBet === 0) {
    raiseAmt = state.config.bigBlind * multiplier;
  } else {
    raiseAmt = Math.floor(state.currentBet * multiplier);
  }
  raiseAmt = Math.max(raiseAmt, state.minRaise);
  const totalNeeded = toCall + raiseAmt;
  if (totalNeeded >= player.chips) {
    return { action: ACTION.ALL_IN };
  }
  return { action: ACTION.RAISE, amount: Math.floor(raiseAmt) };
}
