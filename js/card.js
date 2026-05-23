// 德州扑克 — 卡牌模型与牌组操作
// 每张牌编码为 0-51 的整数: suit * 13 + rank (rank 0=2, 12=A)

function cardRank(card) { return card % 13; }
function cardSuit(card) { return Math.floor(card / 13); }
function cardName(card) {
  return RANK_NAME[cardRank(card)] + SUIT_SYMBOL[cardSuit(card)];
}
function cardColor(card) { return SUIT_COLOR[cardSuit(card)]; }

function createDeck() {
  const deck = [];
  for (let s = 0; s < 4; s++) {
    for (let r = 0; r < 13; r++) {
      deck.push(s * 13 + r);
    }
  }
  return deck;
}

function shuffle(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function combinations(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const result = [];
  const first = arr[0];
  const rest = arr.slice(1);
  for (const combo of combinations(rest, k - 1)) {
    result.push([first, ...combo]);
  }
  for (const combo of combinations(rest, k)) {
    result.push(combo);
  }
  return result;
}
