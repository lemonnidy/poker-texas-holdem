// 德州扑克 — 商城系统

const SHOP_CATALOG = {
  cardBacks: [
    { id: 'default', name: '经典蓝', price: 0, currency: 'free' },
    { id: 'gold', name: '黄金', price: 500, currency: 'gems' },
    { id: 'dragon', name: '龙纹', price: 1000, currency: 'gems' },
    { id: 'phoenix', name: '凤凰', price: 1000, currency: 'gems' },
    { id: 'jade', name: '翡翠', price: 800, currency: 'gems' },
    { id: 'neon', name: '霓虹', price: 600, currency: 'gems' },
    { id: 'carbon', name: '碳纤维', price: 700, currency: 'gems' },
    { id: 'midnight', name: '午夜星空', price: 900, currency: 'gems' },
  ],
  tableThemes: [
    { id: 'default', name: '经典绿', price: 0, currency: 'free' },
    { id: 'royal_blue', name: '皇家蓝', price: 1200, currency: 'gems' },
    { id: 'cherry_wood', name: '樱桃木', price: 1500, currency: 'gems' },
    { id: 'velvet_red', name: '天鹅绒红', price: 2000, currency: 'gems' },
    { id: 'ebony', name: '黑檀木', price: 1800, currency: 'gems' },
  ],
  avatarFrames: [
    { id: 'default', name: '默认', price: 0, currency: 'free' },
    { id: 'silver', name: '白银边框', price: 300, currency: 'gems' },
    { id: 'gold_frame', name: '黄金边框', price: 800, currency: 'gems' },
    { id: 'diamond', name: '钻石边框', price: 2000, currency: 'gems' },
    { id: 'fire', name: '火焰边框', price: 500, currency: 'gems' },
  ],
};

const GEM_PACKS = [
  { id: 'small', gems: 100, chips: 0, price: '$0.99' },
  { id: 'medium', gems: 500, chips: 2000, price: '$4.99' },
  { id: 'large', gems: 1200, chips: 5000, price: '$9.99' },
  { id: 'mega', gems: 5000, chips: 25000, price: '$29.99' },
];

const Shop = {
  state: null,

  init() {
    this.state = Storage.loadShop();
  },

  isOwned(category, itemId) {
    return this.state.ownedItems[category]?.includes(itemId) || false;
  },

  isEquipped(category, itemId) {
    return this.state.equipped[category] === itemId;
  },

  purchaseItem(category, itemId) {
    const item = SHOP_CATALOG[category].find(i => i.id === itemId);
    if (!item || this.isOwned(category, itemId)) return false;
    if (item.currency === 'gems' && !Economy.removeGems(item.price)) return false;
    this.state.ownedItems[category].push(itemId);
    this.save();
    return true;
  },

  equipItem(category, itemId) {
    if (!this.isOwned(category, itemId)) return false;
    this.state.equipped[category] = itemId;
    this.save();
    return true;
  },

  getCatalog(category) {
    return SHOP_CATALOG[category].map(item => ({
      ...item,
      owned: this.isOwned(category, item.id),
      equipped: this.isEquipped(category, item.id),
    }));
  },

  getEquippedCardBack() {
    return this.state.equipped.cardBack || 'default';
  },

  getEquippedTableTheme() {
    return this.state.equipped.tableTheme || 'default';
  },

  save() {
    Storage.saveShop(this.state);
  }
};
