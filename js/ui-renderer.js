// 德州扑克 — UI 渲染器

const UI = {
  // 渲染整个界面
  renderAll(state) {
    this.renderTable(state);
    this.renderCommunityCards(state);
    this.renderPlayers(state);
    this.renderPot(state);
    this.renderControls(state);
    this.renderChipsDisplay();
    this.renderBlindInfo(state);
  },

  renderBlindInfo(state) {
    document.getElementById('blind-info').textContent =
      `盲注 ${state.config.smallBlind}/${state.config.bigBlind} · 第${state.handNumber}手`;
  },

  renderTable(state) {
    const table = document.getElementById('poker-table');
    const theme = Shop.getEquippedTableTheme();
    table.className = 'poker-table theme-' + theme;
  },

  renderCommunityCards(state) {
    const container = document.getElementById('community-cards');
    container.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const card = state.communityCards[i];
      const cardEl = document.createElement('div');
      cardEl.className = 'card community-card' + (card !== undefined ? ' dealt' : ' placeholder');
      if (card !== undefined) {
        cardEl.innerHTML = this.cardInnerHTML(card);
      } else {
        cardEl.innerHTML = '<div class="card-back"></div>';
      }
      cardEl.style.animationDelay = (i * 0.15) + 's';
      container.appendChild(cardEl);
    }
  },

  renderPlayers(state) {
    const container = document.getElementById('players-container');
    container.innerHTML = '';
    for (const p of state.players) {
      if (p.isEliminated) continue;
      const seat = SEAT_POSITIONS[p.seatIndex];
      const el = document.createElement('div');
      el.className = 'player-seat';
      el.style.left = seat.x + '%';
      el.style.top = seat.y + '%';

      if (p.folded) el.classList.add('folded');
      if (state.currentPlayerIndex === state.players.indexOf(p)) el.classList.add('active');
      if (p.isAllIn) el.classList.add('all-in');
      if (p.isHuman) el.classList.add('human');

      // 头像（emoji）
      const avatar = document.createElement('div');
      avatar.className = 'player-avatar';
      avatar.textContent = p.isHuman ? '😎' : (p.avatar || '🤖');

      // 信息
      const info = document.createElement('div');
      info.className = 'player-info';
      info.innerHTML = `
        <div class="player-name">${p.name}${p.isHuman ? '' : ' <span class="ai-badge">AI</span>'}</div>
        <div class="player-chips">$${p.chips.toLocaleString()}</div>
        ${p.betThisRound > 0 ? `<div class="player-bet">下注: $${p.betThisRound}</div>` : ''}
        ${p.isAllIn ? '<div class="all-in-badge">ALL IN</div>' : ''}
        ${p.folded ? '<div class="fold-badge">弃牌</div>' : ''}
      `;

      // 手牌
      const cards = document.createElement('div');
      cards.className = 'hole-cards';
      if (p.holeCards.length > 0 && (p.isHuman || state.phase === PHASE.SHOWDOWN)) {
        for (const card of p.holeCards) {
          const cardEl = document.createElement('div');
          cardEl.className = 'card small';
          cardEl.innerHTML = this.cardInnerHTML(card);
          cards.appendChild(cardEl);
        }
      } else if (p.holeCards.length > 0) {
        // AI 手牌显示背面
        for (let i = 0; i < p.holeCards.length; i++) {
          const cardEl = document.createElement('div');
          cardEl.className = 'card small face-down';
          cardEl.innerHTML = '<div class="card-back"></div>';
          cards.appendChild(cardEl);
        }
      }

      el.appendChild(avatar);
      el.appendChild(info);
      el.appendChild(cards);
      container.appendChild(el);
    }
  },

  renderPot(state) {
    const el = document.getElementById('pot-display');
    el.textContent = state.pot > 0 ? `底池: $${state.pot.toLocaleString()}` : '';
  },

  renderControls(state) {
    const container = document.getElementById('controls');
    const humanPlayer = state.players.find(p => p.isHuman);
    if (!humanPlayer) return;

    const isMyTurn = state.currentPlayerIndex === state.players.indexOf(humanPlayer);
    container.innerHTML = '';

    if (!isMyTurn || humanPlayer.folded || humanPlayer.isAllIn) {
      container.innerHTML = '<div class="waiting-text">等待其他玩家...</div>';
      return;
    }

    const dealer = window.gameController?.dealer;
    if (!dealer) return;

    const availableActions = dealer.getAvailableActions(state.players.indexOf(humanPlayer));
    const btnContainer = document.createElement('div');
    btnContainer.className = 'action-buttons';

    for (const a of availableActions) {
      const btn = document.createElement('button');
      btn.className = 'action-btn btn-' + Object.keys(ACTION).find(k => ACTION[k] === a.action)?.toLowerCase();
      btn.textContent = a.label;
      btn.onclick = () => {
        if (a.action === ACTION.RAISE) {
          this.showRaiseSlider(a, (amount) => {
            window.gameController.processHumanAction(ACTION.RAISE, amount);
          });
        } else {
          window.gameController.processHumanAction(a.action);
        }
      };
      btnContainer.appendChild(btn);
    }

    container.appendChild(btnContainer);
  },

  showRaiseSlider(actionInfo, callback) {
    const container = document.getElementById('controls');
    const min = actionInfo.minAmount || 0;
    const max = actionInfo.maxAmount || 0;
    if (max <= min) { callback(max); return; }

    const sliderHtml = `
      <div class="raise-slider">
        <div class="slider-row">
          <input type="range" min="${min}" max="${max}" value="${Math.floor(min + (max-min)/3)}" step="1" id="raise-slider">
          <span class="raise-amount" id="raise-amount">$${Math.floor(min + (max-min)/3)}</span>
        </div>
        <div class="quick-bets">
          <button class="quick-bet-btn" data-amt="${Math.floor(max/3)}">1/3 底池</button>
          <button class="quick-bet-btn" data-amt="${Math.floor(max/2)}">1/2 底池</button>
          <button class="quick-bet-btn" data-amt="${max}">All-in</button>
        </div>
        <button class="action-btn btn-confirm" id="confirm-raise">确认加注</button>
      </div>
    `;

    const actionsDiv = container.querySelector('.action-buttons');
    if (actionsDiv) actionsDiv.innerHTML = sliderHtml;

    const slider = document.getElementById('raise-slider');
    const amountEl = document.getElementById('raise-amount');
    slider.oninput = () => { amountEl.textContent = '$' + slider.value; };

    document.querySelectorAll('.quick-bet-btn').forEach(btn => {
      btn.onclick = () => {
        slider.value = btn.dataset.amt;
        amountEl.textContent = '$' + btn.dataset.amt;
      };
    });

    document.getElementById('confirm-raise').onclick = () => {
      callback(parseInt(slider.value));
    };
  },

  renderChipsDisplay() {
    document.getElementById('chip-count').textContent = Economy.getChips().toLocaleString();
    document.getElementById('gem-count').textContent = Economy.getGems().toLocaleString();
  },

  showPhaseAnnouncement(phase) {
    const names = { 1: '翻牌前', 2: '翻牌', 3: '转牌', 4: '河牌' };
    if (!names[phase]) return;
    const el = document.getElementById('phase-announce');
    el.textContent = names[phase];
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 1500);
  },

  showHandResult(result) {
    const overlay = document.getElementById('result-overlay');
    const content = document.getElementById('result-content');
    let html = '';
    for (const w of result.winners) {
      let name, amount, handName, reason;
      if (w.username) {
        // 联网模式
        name = w.username;
        amount = w.amount;
        handName = w.hand;
        reason = w.reason;
      } else {
        // 单人模式
        const state = window.gameController?.state || OnlineGameController.state;
        const p = state?.players?.[w.playerIndex];
        name = p?.name || p?.username || '?';
        amount = w.amount;
        handName = w.hand?.categoryName;
        reason = w.reason;
      }
      html += `<div class="winner-row">
        <strong>${name}</strong> 赢得 $${(amount || 0).toLocaleString()}
        ${handName ? ' — ' + handName : (reason ? '(' + reason + ')' : '')}
      </div>`;
    }
    content.innerHTML = html;
    overlay.classList.remove('hidden');
    setTimeout(() => overlay.classList.add('hidden'), 3000);
  },

  showNotification(msg) {
    const el = document.getElementById('notification');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2500);
  },

  cardInnerHTML(card) {
    const rank = RANK_NAME[cardRank(card)];
    const suit = SUIT_SYMBOL[cardSuit(card)];
    const color = cardColor(card);
    return `<span class="card-rank ${color}">${rank}</span><span class="card-suit ${color}">${suit}</span>`;
  },

  // 商店 UI
  showShop() {
    const overlay = document.getElementById('shop-overlay');
    overlay.classList.remove('hidden');
    this.renderShopTab('cardBacks');
  },

  hideShop() {
    document.getElementById('shop-overlay').classList.add('hidden');
  },

  renderShopTab(category) {
    const catalog = Shop.getCatalog(category);
    const titles = { cardBacks: '牌背', tableThemes: '牌桌', avatarFrames: '头像框' };
    const grid = document.getElementById('shop-grid');
    const gems = Economy.getGems();

    let html = `<h3>${titles[category]}</h3><div class="shop-items">`;
    for (const item of catalog) {
      html += `<div class="shop-item ${item.equipped ? 'equipped' : ''} ${item.owned ? 'owned' : ''}">
        <div class="shop-item-preview shop-${category}-${item.id}"></div>
        <div class="shop-item-name">${item.name}</div>
        ${item.owned
          ? (item.equipped
            ? '<button class="shop-btn equipped-btn" disabled>使用中</button>'
            : `<button class="shop-btn equip-btn" data-cat="${category}" data-id="${item.id}">装备</button>`)
          : `<button class="shop-btn buy-btn" data-cat="${category}" data-id="${item.id}" ${gems < item.price ? 'disabled' : ''}>
              ${item.currency === 'free' ? '免费' : '💎 ' + item.price}
            </button>`
        }
      </div>`;
    }
    html += '</div>';
    grid.innerHTML = html;

    // 绑定事件
    grid.querySelectorAll('.equip-btn').forEach(btn => {
      btn.onclick = () => {
        Shop.equipItem(btn.dataset.cat, btn.dataset.id);
        this.renderShopTab(category);
        this.renderAll(window.gameController.state);
      };
    });
    grid.querySelectorAll('.buy-btn').forEach(btn => {
      btn.onclick = () => {
        if (Shop.purchaseItem(btn.dataset.cat, btn.dataset.id)) {
          this.renderShopTab(category);
          this.renderChipsDisplay();
          this.showNotification('购买成功!');
        } else {
          this.showNotification('宝石不足!');
        }
      };
    });
  },

  showGemShop() {
    const overlay = document.getElementById('gemshop-overlay');
    const list = document.getElementById('gemshop-list');
    list.innerHTML = GEM_PACKS.map(pack => `
      <div class="gem-pack">
        <div class="gem-pack-amount">💎 ${pack.gems}</div>
        ${pack.chips > 0 ? `<div class="gem-pack-bonus">+$${pack.chips.toLocaleString()} 筹码</div>` : ''}
        <div class="gem-pack-price">${pack.price}</div>
        <button class="action-btn btn-buy" onclick="window.gameController.buyGemPack('${pack.id}')">购买</button>
      </div>
    `).join('');
    list.innerHTML += `
      <div class="gem-pack ad-pack">
        <div class="gem-pack-amount">📺 看广告</div>
        <div class="gem-pack-bonus">+50 💎 免费</div>
        <button class="action-btn btn-ad" onclick="window.gameController.watchAd()">观看广告</button>
      </div>`;
    overlay.classList.remove('hidden');
  },

  hideGemShop() {
    document.getElementById('gemshop-overlay').classList.add('hidden');
  },

  showDailyBonus() {
    if (!Economy.canClaimDailyBonus()) return;
    const result = Economy.claimDailyBonus();
    this.showNotification(`每日签到第${result.day}天! 获得 $${result.bonus} 筹码`);
    this.renderChipsDisplay();
  }
};
