// 德州扑克 — LocalStorage 持久化

const Storage = {
  save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch(e) {}
  },
  load(key, defaultValue) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : defaultValue;
    } catch(e) { return defaultValue; }
  },
  saveEconomy(economy) {
    this.save('poker_economy', economy);
  },
  loadEconomy() {
    return this.load('poker_economy', {
      chips: DEFAULT_CONFIG.startingChips,
      gems: 0,
      totalChipsEarned: 0,
      totalChipsLost: 0,
      handsPlayed: 0,
      handsWon: 0,
      lastDailyBonus: null,
      consecutiveDays: 0,
    });
  },
  saveShop(shop) {
    this.save('poker_shop', shop);
  },
  loadShop() {
    return this.load('poker_shop', {
      ownedItems: { cardBacks: ['default'], tableThemes: ['default'], avatarFrames: ['default'] },
      equipped: { cardBack: 'default', tableTheme: 'default', avatarFrame: 'default' },
    });
  },
  saveSettings(settings) {
    this.save('poker_settings', settings);
  },
  loadSettings() {
    return this.load('poker_settings', { opponentCount: 5, soundEnabled: true });
  }
};
