// 服务端游戏逻辑 — 权威状态机（从客户端代码适配而来）

// === Constants ===
const RANK = { TWO:0, THREE:1, FOUR:2, FIVE:3, SIX:4, SEVEN:5, EIGHT:6, NINE:7, TEN:8, J:9, Q:10, K:11, A:12 };
const RANK_NAME = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const SUIT_SYMBOL = ['♠','♥','♣','♦'];
const HAND_CATEGORY = { HIGH_CARD:0, ONE_PAIR:1, TWO_PAIR:2, THREE_KIND:3, STRAIGHT:4, FLUSH:5, FULL_HOUSE:6, FOUR_KIND:7, STRAIGHT_FLUSH:8 };
const HAND_NAME = ['高牌','一对','两对','三条','顺子','同花','葫芦','四条','同花顺'];
const PHASE = { WAITING:0, PREFLOP:1, FLOP:2, TURN:3, RIVER:4, SHOWDOWN:5, HAND_END:6 };
const ACTION = { FOLD:0, CHECK:1, CALL:2, RAISE:3, ALL_IN:4 };

// === Card utils ===
function cardRank(c) { return c % 13; }
function cardSuit(c) { return Math.floor(c / 13); }

function createDeck() {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) d.push(s * 13 + r);
  return d;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function combinations(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const result = [];
  const first = arr[0], rest = arr.slice(1);
  for (const c of combinations(rest, k - 1)) result.push([first, ...c]);
  for (const c of combinations(rest, k)) result.push(c);
  return result;
}

// === Hand Evaluator ===
function evaluate5Cards(cards) {
  const ranks = cards.map(cardRank).sort((a, b) => b - a);
  const suits = cards.map(cardSuit);
  const isFlush = suits.every(s => s === suits[0]);
  let isStraight = false, straightHigh = ranks[0];
  if (ranks[0] - ranks[4] === 4 && new Set(ranks).size === 5) {
    isStraight = true; straightHigh = ranks[0];
  } else if (ranks[0] === 12 && ranks[1] === 3 && ranks[2] === 2 && ranks[3] === 1 && ranks[4] === 0) {
    isStraight = true; straightHigh = 3;
  }
  const freq = {};
  ranks.forEach(r => { freq[r] = (freq[r] || 0) + 1; });
  const groups = Object.entries(freq).map(([r, c]) => [parseInt(r), c]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  let category, kickers;
  if (isFlush && isStraight && ranks[0] === 12 && ranks[1] === 11) {
    category = HAND_CATEGORY.STRAIGHT_FLUSH; kickers = [12, 11, 10, 9, 8];
  } else if (isFlush && isStraight) {
    category = HAND_CATEGORY.STRAIGHT_FLUSH;
    kickers = ranks[0] === 12 && ranks[4] === 0 ? [3, 2, 1, 0, -1] : ranks;
  } else if (groups[0][1] === 4) {
    category = HAND_CATEGORY.FOUR_KIND; kickers = [groups[0][0], groups[0][0], groups[0][0], groups[0][0], groups[1][0]];
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    category = HAND_CATEGORY.FULL_HOUSE; kickers = [groups[0][0], groups[0][0], groups[0][0], groups[1][0], groups[1][0]];
  } else if (isFlush) {
    category = HAND_CATEGORY.FLUSH; kickers = ranks;
  } else if (isStraight) {
    category = HAND_CATEGORY.STRAIGHT; kickers = ranks[0] === 12 && ranks[4] === 0 ? [3, 2, 1, 0, -1] : ranks;
  } else if (groups[0][1] === 3) {
    category = HAND_CATEGORY.THREE_KIND; kickers = [groups[0][0], groups[0][0], groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    category = HAND_CATEGORY.TWO_PAIR; kickers = [groups[0][0], groups[0][0], groups[1][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2) {
    category = HAND_CATEGORY.ONE_PAIR; kickers = [groups[0][0], groups[0][0], groups[1][0], groups[2][0], groups[3][0]];
  } else {
    category = HAND_CATEGORY.HIGH_CARD; kickers = ranks;
  }
  const score = category * 371293 + kickers[0]*28561 + kickers[1]*2197 + kickers[2]*169 + kickers[3]*13 + kickers[4];
  return { category, categoryName: HAND_NAME[category], score, kickers };
}

function evaluateHand(holeCards, communityCards) {
  const all = [...holeCards, ...communityCards];
  if (all.length < 5) return null;
  let best = null;
  for (const combo of combinations(all, 5)) {
    const r = evaluate5Cards(combo);
    if (!best || r.score > best.score) best = r;
  }
  return best;
}

// === 导出（Node.js CommonJS） ===
module.exports = {
  RANK, RANK_NAME, SUIT_SYMBOL, HAND_CATEGORY, HAND_NAME, PHASE, ACTION,
  cardRank, cardSuit, createDeck, shuffle, combinations,
  evaluate5Cards, evaluateHand
};
