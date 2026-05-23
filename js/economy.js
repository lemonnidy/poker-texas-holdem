// 德州扑克 — 经济系统

const Economy = {
  state: null,

  init() {
    this.state = Storage.loadEconomy();
  },

  getChips() { return this.state.chips; },
  getGems() { return this.state.gems; },

  addChips(amount, reason) {
    this.state.chips += amount;
    this.state.totalChipsEarned += amount;
    this.save();
  },

  removeChips(amount, reason) {
    if (this.state.chips < amount) return false;
    this.state.chips -= amount;
    this.state.totalChipsLost += amount;
    this.save();
    return true;
  },

  addGems(amount) {
    this.state.gems += amount;
    this.save();
  },

  removeGems(amount) {
    if (this.state.gems < amount) return false;
    this.state.gems -= amount;
    this.save();
    return true;
  },

  recordHand(won) {
    this.state.handsPlayed++;
    if (won) this.state.handsWon++;
    this.save();
  },

  canClaimDailyBonus() {
    if (!this.state.lastDailyBonus) return true;
    return Date.now() - this.state.lastDailyBonus >= DEFAULT_CONFIG.dailyBonusCooldown;
  },

  claimDailyBonus() {
    const tiers = [500, 750, 1000, 1500, 2000, 3000, 5000];
    const dayIndex = this.state.consecutiveDays % tiers.length;
    const bonus = tiers[dayIndex];
    this.state.chips += bonus;
    this.state.lastDailyBonus = Date.now();
    this.state.consecutiveDays++;
    this.save();
    return { day: dayIndex + 1, bonus };
  },

  save() {
    Storage.saveEconomy(this.state);
  }
};
