/* ui.js — 画面どうしで共通に使う部品：アイコン、下のタブ、上のタブ、折れ線、数字の書き方、トースト */
import { unreadCount, getLastMarket } from './store.js';

/* ---- アイコン(24×24。線は currentColor) ----
   icon(name, cls) で <svg> の文字列を返す。名前の後ろに -f が付くものは塗りつぶし版 */
const P = {
  home: '<path d="M4 10.2 12 3.8l8 6.4V20a1 1 0 0 1-1 1h-4.6v-6.2H9.6V21H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  'home-f': '<path d="M3.6 10.1 12 3.4l8.4 6.7V20.2a1.1 1.1 0 0 1-1.1 1.1h-4.6v-6.4H9.3v6.4H4.7a1.1 1.1 0 0 1-1.1-1.1z" fill="currentColor"/>',
  wallet: '<rect x="3" y="5.2" width="18" height="13.6" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.4 10h17.2" stroke="currentColor" stroke-width="1.7"/>',
  'wallet-f': '<rect x="2.6" y="4.8" width="18.8" height="14.4" rx="2.6" fill="currentColor"/><path d="M2.6 10.1h18.8" stroke="#fff" stroke-width="2.2"/>',
  globe: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.6 12h16.8M12 3.4c-2.6 2.6-3.6 5.6-3.6 8.6s1 6 3.6 8.6M12 3.4c2.6 2.6 3.6 5.6 3.6 8.6s-1 6-3.6 8.6M5 7.6h14M5 16.4h14" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  'globe-f': '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.6 12h16.8M12 3.4c-2.6 2.6-3.6 5.6-3.6 8.6s1 6 3.6 8.6M12 3.4c2.6 2.6 3.6 5.6 3.6 8.6s-1 6-3.6 8.6M5 7.6h14M5 16.4h14" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  user: '<circle cx="12" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.6 20.2c.6-3.6 3.6-5.8 7.4-5.8s6.8 2.2 7.4 5.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  'user-f': '<circle cx="12" cy="7.2" r="3.7" fill="currentColor"/><path d="M4.2 20.4 6.6 14c.3-.8 1-1.3 1.8-1.3h7.2c.8 0 1.5.5 1.8 1.3l2.4 6.4z" fill="currentColor"/>',
  bell: '<path d="M6.4 16.6v-5.2a5.6 5.6 0 0 1 11.2 0v5.2l1.6 2H4.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 20.4a2 2 0 0 0 4 0M12 3.2v2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  'bell-f': '<path d="M6 16.6v-5.2a6 6 0 0 1 12 0v5.2l1.8 2.2H4.2z" fill="currentColor"/><path d="M10 20.4a2 2 0 0 0 4 0M12 3v2.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  eye: '<path d="M2.4 12S5.8 5.8 12 5.8 21.6 12 21.6 12 18.2 18.2 12 18.2 2.4 12 2.4 12z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  'eye-off': '<path d="M2.4 12S5.8 5.8 12 5.8 21.6 12 21.6 12 18.2 18.2 12 18.2 2.4 12 2.4 12z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  info: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 10.6v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.1" fill="currentColor"/>',
  ext: '<path d="M10 5H6.2A1.2 1.2 0 0 0 5 6.2v11.6A1.2 1.2 0 0 0 6.2 19h11.6a1.2 1.2 0 0 0 1.2-1.2V14M13.6 5H19v5.4M19 5l-8.2 8.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  gear: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.8l1.6 2.4 2.8-.8.6 2.8 2.8.6-.8 2.8 2.4 1.6-2.4 1.6.8 2.8-2.8.6-.6 2.8-2.8-.8L12 21.2l-1.6-2.4-2.8.8-.6-2.8-2.8-.6.8-2.8L2.8 12l2.4-1.6-.8-2.8 2.8-.6.6-2.8 2.8.8z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  sort: '<path d="M8 4v15M8 19l-3-3M8 19l3-3M16 20V5M16 5l-3 3M16 5l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  unlink: '<path d="M9.6 14.4l4.8-4.8M7.4 11.2 5.6 13a3.6 3.6 0 0 0 5.1 5.1l1.8-1.8M16.6 12.8l1.8-1.8a3.6 3.6 0 0 0-5.1-5.1l-1.8 1.8M3.6 3.6l16.8 16.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  link: '<path d="M9.6 14.4l4.8-4.8M10.8 7.2l1.8-1.8a3.8 3.8 0 0 1 5.4 5.4l-1.8 1.8M13.2 16.8l-1.8 1.8A3.8 3.8 0 0 1 6 13.2l1.8-1.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  clock: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.4V12l3 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  chevd: '<path d="M6.5 9.5 12 15l5.5-5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  chevr: '<path d="M9.5 6.5 15 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  chevl: '<path d="M14.5 6.5 9 12l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.4 15.4 20 20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  star: '<path d="M12 3.6l2.5 5.4 5.9.6-4.4 4 1.2 5.8L12 16.5l-5.2 2.9L8 13.6l-4.4-4 5.9-.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  'star-f': '<path d="M12 3.6l2.5 5.4 5.9.6-4.4 4 1.2 5.8L12 16.5l-5.2 2.9L8 13.6l-4.4-4 5.9-.6z" fill="currentColor"/>',
  trend: '<path d="M3 17.5 9 11l3.4 3.4L19.6 6.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.6 6.2h5.6v5.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
};
export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;
}

/* ---- 下のタブ ----
   active は 'home' | 'assets' | 'market' | 'account' | 'notice'。
   お知らせのバッジは、まだ開いていないお知らせの数(store.js)。0 件なら出さない */
const TABS = [
  ['home', '#/home', 'home', 'ホーム'],
  ['assets', '#/assets', 'wallet', '資産情報'],
  ['market', '#/market/index', 'globe', 'マーケット'],
  ['account', '#/account', 'user', 'アカウント'],
  ['notice', '#/notice', 'bell', 'お知らせ'],
];
export function tabbar(active) {
  const badge = unreadCount();
  return `<nav class="tabbar" aria-label="メニュー">${TABS.map(([k, href, ic, label]) => {
    const on = k === active;
    const mark = k === 'notice' && badge > 0 ? `<span class="badge">${badge}</span>` : '';
    if (k === 'market') href = getLastMarket();
    return `<a href="${href}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${icon(on ? ic + '-f' : ic)}${mark}<span>${label}</span></a>`;
  }).join('')}</nav>`;
}

/* ---- 上のタブ(横にずらせる) ----
   items: [[key, label, href], ...] */
export function toptabs(items, active) {
  return `<div class="toptabs" role="tablist">${items.map(([k, label, href]) =>
    `<a href="${href}" role="tab" class="${k === active ? 'on' : ''}"${k === active ? ' aria-selected="true"' : ''}>${label}</a>`).join('')}</div>`;
}

/* 選ばれている上のタブを、なるべく真ん中に寄せる(両どなりのタブも見えるように。mount で呼ぶ)。
   PC ではマウスのホイール(縦回し)でも横にずらせるようにする */
export function revealTab(root) {
  root.querySelectorAll('.toptabs').forEach(bar => {
    const on = bar.querySelector('.on');
    if (on) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
    bar.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const x = bar.scrollLeft; bar.scrollLeft += e.deltaY;
      if (bar.scrollLeft !== x) e.preventDefault();
    }, { passive: false });
  });
}

/* ---- 折れ線(小さなチャート) ----
   pts: 数の配列。base: 点線を引く値(前日終値など)。省略時は最初の値 */
/* span: 折れ線が横幅のどこまでか(0〜1)。場中で途中までしかないときに使う。点線は常に端まで */
export function spark(pts, { w = 80, h = 40, color = 'var(--up-line)', base, pad = 2, width = 1.4, dash = true, span = 1 } = {}) {
  const b = base ?? pts[0];
  const lo = Math.min(...pts, b), hi = Math.max(...pts, b);
  const sx = ((w - pad * 2) * span) / Math.max(1, pts.length - 1);
  const sy = (h - pad * 2) / ((hi - lo) || 1);
  const Y = v => (pad + (hi - v) * sy).toFixed(1);
  const d = pts.map((v, i) => `${(pad + i * sx).toFixed(1)},${Y(v)}`).join(' ');
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
    ${dash ? `<line x1="0" x2="${w}" y1="${Y(b)}" y2="${Y(b)}" stroke="${color}" stroke-width="1" stroke-dasharray="2 2"/>` : ''}
    <polyline points="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/* ---- 数字の書き方 ---- */
export const fmt = (n, d = 0) => Number(n).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d });
export const signed = (n, d = 0) => (n > 0 ? '+' : n < 0 ? '-' : '') + fmt(Math.abs(n), d);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---- トースト(作り込んでいない操作を押したときの一言) ---- */
export function toast(msg) {
  const app = document.getElementById('app');
  app.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  app.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}
