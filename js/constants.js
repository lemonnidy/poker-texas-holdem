// 德州扑克 — 所有枚举和配置常量

const RANK = { TWO:0, THREE:1, FOUR:2, FIVE:3, SIX:4, SEVEN:5, EIGHT:6, NINE:7, TEN:8, J:9, Q:10, K:11, A:12 };
const RANK_NAME = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const SUIT = { SPADE:0, HEART:1, CLUB:2, DIAMOND:3 };
const SUIT_SYMBOL = ['♠','♥','♣','♦'];
const SUIT_COLOR = ['black','red','black','red'];

const HAND_CATEGORY = {
  HIGH_CARD: 0, ONE_PAIR: 1, TWO_PAIR: 2, THREE_KIND: 3,
  STRAIGHT: 4, FLUSH: 5, FULL_HOUSE: 6, FOUR_KIND: 7, STRAIGHT_FLUSH: 8
};
const HAND_NAME = ['高牌','一对','两对','三条','顺子','同花','葫芦','四条','同花顺'];

const PHASE = {
  WAITING: 0, PREFLOP: 1, FLOP: 2, TURN: 3, RIVER: 4, SHOWDOWN: 5, HAND_END: 6
};

const ACTION = { FOLD: 0, CHECK: 1, CALL: 2, RAISE: 3, ALL_IN: 4 };

const AI_PERSONALITY = {
  TIGHT_AGGRESSIVE: { name:'紧凶', vpip:0.18, aggression:0.70, bluffFreq:0.05 },
  LOOSE_PASSIVE:    { name:'松被动', vpip:0.40, aggression:0.20, bluffFreq:0.03 },
  TIGHT_PASSIVE:    { name:'紧被动', vpip:0.15, aggression:0.20, bluffFreq:0.02 },
  LOOSE_AGGRESSIVE: { name:'松凶', vpip:0.35, aggression:0.70, bluffFreq:0.12 },
  MANIAC:           { name:'疯子', vpip:0.55, aggression:0.90, bluffFreq:0.20 },
  ROCK:             { name:'岩石', vpip:0.10, aggression:0.50, bluffFreq:0.01 }
};

const DEFAULT_CONFIG = {
  startingChips: 10000,
  smallBlind: 50,
  bigBlind: 100,
  opponentCount: 5,
  blindInterval: 10,
  blindMultiplier: 1.5,
  dailyBonusChips: 1000,
  dailyBonusCooldown: 86400000,
};

const SEAT_POSITIONS = [
  { x: 50, y: 85 },  // 0 - 底部中央（玩家）
  { x: 82, y: 50 },  // 1
  { x: 82, y: 15 },  // 2
  { x: 50, y: 5  },  // 3
  { x: 18, y: 15 },  // 4
  { x: 18, y: 50 },  // 5
  { x: 28, y: 78 },  // 6
  { x: 72, y: 78 },  // 7
];
