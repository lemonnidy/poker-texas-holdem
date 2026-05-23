// 德州扑克 — 广告系统（占位实现）

const Ads = {
  init() {
    // 实际部署时加载 AdSense
    // const script = document.createElement('script');
    // script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
    // script.async = true;
    // script.setAttribute('data-ad-client', 'ca-pub-XXXXXXXXXXXX');
    // document.head.appendChild(script);
  },

  showRewardedAd(onComplete) {
    // 模拟激励广告：显示倒计时
    const overlay = document.getElementById('ad-overlay');
    if (!overlay) { onComplete(); return; }
    overlay.classList.remove('hidden');
    let countdown = 5;
    const el = overlay.querySelector('.ad-countdown');
    const bar = overlay.querySelector('.ad-progress-fill');
    el.textContent = countdown;
    const interval = setInterval(() => {
      countdown--;
      el.textContent = countdown;
      if (bar) bar.style.width = ((5 - countdown) / 5 * 100) + '%';
      if (countdown <= 0) {
        clearInterval(interval);
        overlay.classList.add('hidden');
        onComplete();
      }
    }, 1000);
  },

  getReward() {
    return { gems: 50, chips: 0 };
  }
};
