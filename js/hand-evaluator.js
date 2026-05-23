// 德州扑克 — 手牌评估器
// 7张牌中选最佳5张，返回可直接比较的分数

function evaluate5Cards(cards) {
  const ranks = cards.map(cardRank).sort((a, b) => b - a);
  const suits = cards.map(cardSuit);
  const isFlush = suits.every(s => s === suits[0]);

  // 检查顺子
  let isStraight = false;
  let straightHigh = ranks[0];
  if (ranks[0] - ranks[4] === 4 && new Set(ranks).size === 5) {
    isStraight = true;
    straightHigh = ranks[0];
  } else if (ranks[0] === 12 && ranks[1] === 3 && ranks[2] === 2 && ranks[3] === 1 && ranks[4] === 0) {
    isStraight = true;
    straightHigh = 3; // A-2-3-4-5 顺子，5为高牌
  }

  // 统计每个rank的出现次数，按(次数, rank)降序
  const freq = {};
  ranks.forEach(r => { freq[r] = (freq[r] || 0) + 1; });
  const groups = Object.entries(freq)
    .map(([r, c]) => [parseInt(r), c])
    .sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  let category, kickers;

  if (isFlush && isStraight && ranks[0] === 12 && ranks[1] === 11) {
    category = HAND_CATEGORY.STRAIGHT_FLUSH;
    kickers = [12, 11, 10, 9, 8]; // 皇家同花顺
  } else if (isFlush && isStraight) {
    category = HAND_CATEGORY.STRAIGHT_FLUSH;
    kickers = isStraight && ranks[0] === 12 && ranks[4] === 0
      ? [3, 2, 1, 0, -1]
      : ranks;
  } else if (groups[0][1] === 4) {
    category = HAND_CATEGORY.FOUR_KIND;
    kickers = [groups[0][0], groups[0][0], groups[0][0], groups[0][0], groups[1][0]];
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    category = HAND_CATEGORY.FULL_HOUSE;
    kickers = [groups[0][0], groups[0][0], groups[0][0], groups[1][0], groups[1][0]];
  } else if (isFlush) {
    category = HAND_CATEGORY.FLUSH;
    kickers = ranks;
  } else if (isStraight) {
    category = HAND_CATEGORY.STRAIGHT;
    kickers = ranks[0] === 12 && ranks[4] === 0 ? [3, 2, 1, 0, -1] : ranks;
  } else if (groups[0][1] === 3) {
    category = HAND_CATEGORY.THREE_KIND;
    kickers = [groups[0][0], groups[0][0], groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    category = HAND_CATEGORY.TWO_PAIR;
    kickers = [groups[0][0], groups[0][0], groups[1][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2) {
    category = HAND_CATEGORY.ONE_PAIR;
    kickers = [groups[0][0], groups[0][0], groups[1][0], groups[2][0], groups[3][0]];
  } else {
    category = HAND_CATEGORY.HIGH_CARD;
    kickers = ranks;
  }

  const score = category * 371293 + kickers[0] * 28561 + kickers[1] * 2197
    + kickers[2] * 169 + kickers[3] * 13 + kickers[4];

  return { category, categoryName: HAND_NAME[category], bestFive: [...cards].sort((a,b) => kickers.indexOf(cardRank(a)) - kickers.indexOf(cardRank(b))), score };
}

function evaluateHand(holeCards, communityCards) {
  const all = [...holeCards, ...communityCards];
  if (all.length < 5) return null;
  const combos = combinations(all, 5);
  let best = null;
  for (const combo of combos) {
    const result = evaluate5Cards(combo);
    if (!best || result.score > best.score) best = result;
  }
  return best;
}

// 自测
(function test() {
  const assert = (cond, msg) => { if (!cond) console.error('FAIL:', msg); };
  // 同花顺 10♠ J♠ Q♠ K♠ A♠ 对应的编码
  const sf = [SUIT.SPADE*13+8, SUIT.SPADE*13+9, SUIT.SPADE*13+10, SUIT.SPADE*13+11, SUIT.SPADE*13+12];
  const r1 = evaluate5Cards(sf);
  assert(r1.category === HAND_CATEGORY.STRAIGHT_FLUSH, '皇家同花顺');
  // 四条
  const fk = [0,13,26,39,5]; // 四个2 + 7
  const r2 = evaluate5Cards(fk);
  assert(r2.category === HAND_CATEGORY.FOUR_KIND, '四条');
  assert(r1.score > r2.score, '同花顺 > 四条');
  // 葫芦
  const fh = [0,13,26,1,14]; // 三个2 + 两个3
  const r3 = evaluate5Cards(fh);
  assert(r3.category === HAND_CATEGORY.FULL_HOUSE, '葫芦');
  assert(r2.score > r3.score, '四条 > 葫芦');
  // 同花
  const fl = [0,1,2,3,7];
  const r4 = evaluate5Cards(fl);
  assert(r4.category === HAND_CATEGORY.FLUSH, '同花');
  // 顺子
  const st = [0,14,2,3,4]; // A2345 wheel, mixed suits
  const r5 = evaluate5Cards(st);
  assert(r5.category === HAND_CATEGORY.STRAIGHT, '顺子(A-5)');
  // 三条
  const tk = [0,13,26,5,7];
  const r6 = evaluate5Cards(tk);
  assert(r6.category === HAND_CATEGORY.THREE_KIND, '三条');
  // 两对
  const tp = [0,13,1,14,5];
  const r7 = evaluate5Cards(tp);
  assert(r7.category === HAND_CATEGORY.TWO_PAIR, '两对');
  // 一对
  const op = [0,13,5,7,9];
  const r8 = evaluate5Cards(op);
  assert(r8.category === HAND_CATEGORY.ONE_PAIR, '一对');
  // 高牌
  const hc = [0,2,4,6,8];
  const r9 = evaluate5Cards(hc);
  assert(r9.category === HAND_CATEGORY.HIGH_CARD, '高牌');

  // 7选5测试：同花顺+对子 → 选同花顺
  const hole = [SUIT.SPADE*13+10, SUIT.SPADE*13+11]; // Q♠ K♠
  const comm = [SUIT.SPADE*13+8, SUIT.SPADE*13+9, SUIT.SPADE*13+12, 0, 1]; // 10♠ J♠ A♠ 2♠ 3♠
  const r10 = evaluateHand(hole, comm);
  assert(r10.category === HAND_CATEGORY.STRAIGHT_FLUSH, '7选5应选出同花顺而非对子');

  console.log('手牌评估器测试完成');
})();
