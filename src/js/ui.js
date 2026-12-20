/* ui.js — 画面どうしで共通に使う部品：アイコン、下のタブ、上のタブ、折れ線、数字の書き方、トースト(toast・placeToast)、
   下から出すシート(openSheet)、外部サイトへ移る前の確認(openExt)、戻る(goBack)、いちばん上へ(toTop) */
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
  /* 注意(三角に「!」)。画面を出せなかったときなどに使う */
  warn: '<path d="M10.5 4.6a1.7 1.7 0 0 1 3 0l7.6 13.6a1.7 1.7 0 0 1-1.5 2.5H4.4a1.7 1.7 0 0 1-1.5-2.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 9.6v4.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.15" fill="currentColor"/>',
};
export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;
}

/* ---- 下のタブ ----
   active は 'home' | 'assets' | 'market' | 'account' | 'notice'。
   お知らせのバッジは、まだ開いていないお知らせの数(store.js)。0 件なら出さない(100 件以上は「99+」)。
   選ばれているタブをもう一度押すと、その画面のいちばん上へ戻る(main.js。iPhone のアプリと同じ) */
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
    /* 数は見た目だけにして、読み上げは「お知らせ 未読5件」とまとめる */
    const mark = k === 'notice' && badge > 0
      ? `<span class="badge" aria-hidden="true">${badge > 99 ? '99+' : badge}</span>` : '';
    const sr = mark ? `<span class="sr">(未読${badge}件)</span>` : '';
    if (k === 'market') href = getLastMarket();
    return `<a href="${href}" data-tab="${k}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${icon(on ? ic + '-f' : ic)}${mark}<span>${label}</span>${sr}</a>`;
  }).join('')}</nav>`;
}

/* ---- 上のタブ(横にずらせる) ----
   items: [[key, label, href], ...]。label を渡すと、読み上げ用のタブ全体の名前になる。
   キーボードでは、選ばれているタブにだけ Tab で止まり、←→ Home End でとなりのタブへ移る(main.js) */
export function toptabs(items, active, label = '') {
  return `<div class="toptabs" role="tablist"${label ? ` aria-label="${esc(label)}"` : ''}>${items.map(([k, text, href]) => {
    const on = k === active;
    return `<a href="${href}" role="tab" class="${on ? 'on' : ''}" aria-selected="${on}"${on ? '' : ' tabindex="-1"'}>${text}</a>`;
  }).join('')}</div>`;
}

/* 選ばれている上のタブを、なるべく真ん中に寄せる(両どなりのタブも見えるように。mount で呼ぶ)。
   タブを押して画面が替わったときは、前の画面で見ていた横の位置から、するっと寄せる(はじめて開いたときは、すぐその位置)。
   PC ではマウスのホイール(縦回し)でも横にずらせるようにする */
const tabLeft = new Map();   // タブの並び(先頭のリンク先で見分ける)ごとの、前の横の位置
export function revealTab(root) {
  root.querySelectorAll('.toptabs').forEach(bar => {
    const id = bar.querySelector('a')?.getAttribute('href') || '';
    const on = bar.querySelector('.on');
    const max = bar.scrollWidth - bar.clientWidth;
    const target = on ? Math.max(0, Math.min(max, on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2)) : 0;
    const prev = tabLeft.get(id);
    if (prev === undefined || calm() || Math.abs(prev - target) < 1) bar.scrollLeft = target;
    else { bar.scrollLeft = prev; requestAnimationFrame(() => bar.scrollTo({ left: target, behavior: 'smooth' })); }
    tabLeft.set(id, target);
    bar.addEventListener('scroll', () => tabLeft.set(id, bar.scrollLeft), { passive: true });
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
  /* 値がまだないとき(データの準備中など)は、画面ごと止めずに同じ大きさの空きだけを返す */
  if (!Array.isArray(pts) || !pts.length) return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"></svg>`;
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

/* 動きを減らす設定(端末の「視差効果を減らす」など)のときは、シートやスクロールを動かさずに切り替える */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- トースト(画面の下に一瞬出す一言。ⓘの説明、コピーした・保存した などの小さなお知らせ) ----
   toast(msg) で出す。出ている間に次が来たら、積み重ねずに文言を差し替えて出し直す(少し弾ませて、新しい一言だと分かるように)。
   出す長さは文字数に合わせる(短い一言は約1.8秒、長くても4秒まで)。toast(msg, ms) で長さを決めてもよい。
   読み上げで確実に伝わるよう、同じ要素(role="status")を使い回す(main.js が最初に置いておく)。
   下からのシートが開いている間は、シートの中の文やボタンに重ならないよう、いちばん上のシートの上端のすぐ上に出す(placeToast) */
let toastTimer = 0;
export function toast(msg, ms) {
  const app = document.getElementById('app');
  let t = app.querySelector(':scope > .toast');
  if (!t) {
    t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-atomic', 'true');
    app.appendChild(t);
  }
  const text = String(msg), again = t.classList.contains('show');
  clearTimeout(toastTimer);
  t.textContent = text;
  placeToast(true);
  t.classList.add('show');
  if (again && !calm()) t.animate([{ scale: '.94' }, { scale: '1' }], { duration: 180, easing: 'ease-out' });
  toastTimer = setTimeout(() => t.classList.remove('show'), ms ?? Math.min(4000, Math.max(1800, 1000 + text.length * 70)));
}
/* トーストの出る高さを、いま開いているシートに合わせ直す(シートを開け閉めしたときに、ここと main.js が呼ぶ)。
   シートがなければ base.css の決まりの位置(下のタブのすぐ上)。シートが画面の上近くまで伸びていて、
   上端の上に入りきらないときは、ステータスバーのすぐ下に出す。force がなければ、出ている間だけ合わせる */
export function placeToast(force = false) {
  const app = document.getElementById('app');
  const t = app?.querySelector(':scope > .toast');
  if (!t || (!force && !t.classList.contains('show'))) return;
  t.style.top = t.style.bottom = '';
  /* 後から開いたシートほど後ろに並ぶので、最後のものがいちばん上(閉じかけのものは数えない) */
  const sh = [...app.querySelectorAll('#view .scr > .sheet:not(.out), :scope > .sheet:not(.out)')].pop();
  if (!sh) return;
  /* シートは画面の下端に付いているので、上端の高さはシートの高さから求める(せり上がる途中の動きや、
     表示設定の文字の拡大(account.css の zoom)があっても、見た目どおりの高さになる) */
  const h = sh.getBoundingClientRect().height, room = app.getBoundingClientRect().height - h;
  const status = app.querySelector(':scope > .status-tap')?.offsetHeight || 44;
  if (room - status - 8 >= t.offsetHeight + 12) t.style.bottom = `${h + 12}px`;
  else { t.style.top = `${status + 8}px`; t.style.bottom = 'auto'; }
}

/* ---- 下から出すシート(どの画面からでも使える共通の仕組み) ----
   const sheet = openSheet({ html, label, labelledby, describedby, cls, onClose })
     html         シートの中身の HTML(上のつまみ .sheet-grip はこちらで付ける)。見出しは <h2 class="sheet-ttl"> にすると、
                  どの画面のシートとも同じ形になる(右上の ✕ は .sheet-x。base.css)
     label        読み上げ用のシートの名前。中身に見出しがあるときは、代わりに labelledby にその見出しの id を渡す
     describedby  説明文の id(あれば)
     cls          シートに足すクラス(中身の見た目は画面ごとの CSS で決める)
     onClose(r)   閉じ終わったときに呼ぶ。r は 'ok'(sheet.close('ok') で閉じた) / 'cancel'(地・つまみ・Esc・
                  [data-sheet-close] の付いたボタン・つまみを下へ引いた) / 'route'(画面が替わった)
   返り値の sheet.el がシートの要素、sheet.close(r) で閉じる。
   いまの画面(#view .scr)の上に出し、次のことはここでまとめて受け持つ:
   - 下からせり上がって出て、閉じるときは下がって消える(動きを減らす設定なら動かさない。base.css)
   - 開いている間は後ろの画面に触れず(inert)、後ろの画面は縦に動かない(base.css)
   - フォーカスはシートへ移し、Tab はシートの中だけを回る。閉じたら開く前にフォーカスのあった所へ戻す
   - 重ねて開いたときは、いま出ているシート(画面が URL で自分で描いたシートも含む)より上に、暗い地とシートを置く
     (下のシートも暗くなり、2枚が続いて見えないように)。Esc などはいちばん上のシートだけが受け取る
     (下の画面が自分で出したシートにも Esc を渡さない)
   - 開いている間に出すトーストは、シートの上端の上に出す(toast / placeToast)
   - 画面が切り替わったら閉じる(main.js が closeSheets を呼ぶ。後ろの画面が同じままなら下がって消え、別の画面ならすぐ消える)
   - 処理中(シートに aria-busy="true" を付けている間)は、地・つまみ・Esc などでは閉じない(close('ok') だけ効く) */
const sheets = [];   // 開いているシート(後から開いたものほど後ろ)
const FOCUSABLE = 'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])';

export function openSheet({ html = '', label = '', labelledby = '', describedby = '', cls = '', onClose } = {}) {
  const host = document.querySelector('#view .scr') || document.getElementById('app');
  const opener = document.activeElement;
  const dim = document.createElement('div');
  dim.className = 'sheet-dim';
  const el = document.createElement('div');
  el.className = ('sheet ' + cls).trim();
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  if (labelledby) el.setAttribute('aria-labelledby', labelledby); else if (label) el.setAttribute('aria-label', label);
  if (describedby) el.setAttribute('aria-describedby', describedby);
  el.tabIndex = -1;
  el.innerHTML = `<div class="sheet-grip" data-sheet-close aria-hidden="true"></div>${html}`;
  /* 後ろにあるもの(画面の中身・下のタブ・先に開いていたシート)を触れなくする。もともと触れなくしてあったものは、閉じても触らない */
  const behind = [...host.children].filter(n => !n.inert);
  behind.forEach(n => { n.inert = true; });
  /* 重なりの順: いちばん上にあるシート・地(閉じかけも含む)のすぐ上に置く。何も開いていなければ base.css と同じ 30 / 31 */
  const z = [...host.children].filter(n => n.matches('.sheet,.sheet-dim'))
    .reduce((m, n) => Math.max(m, parseInt(getComputedStyle(n).zIndex, 10) || 0), 29);
  dim.style.zIndex = z + 1;
  el.style.zIndex = z + 2;
  host.append(dim, el);

  let open = true;
  const sheet = { el, close };
  /* animate: 下がって消える動きを見せるか('route' のときは、ふつうは見せずにすぐ消す) */
  function close(reason = 'cancel', animate = reason !== 'route') {
    if (!open || (reason === 'cancel' && el.getAttribute('aria-busy') === 'true')) return;
    open = false;
    sheets.splice(sheets.indexOf(sheet), 1);
    behind.forEach(n => { n.inert = false; });
    const remove = () => { dim.remove(); el.remove(); };
    /* フォーカスは開く前の所へ戻す(画面が替わるときは、次の画面が決める)。動きを減らす設定ですぐ消すときも同じ */
    const refocus = () => { if (reason !== 'route' && opener?.isConnected && !opener.closest('[inert]')) opener.focus({ preventScroll: true }); };
    if (!animate || !host.isConnected || calm()) { remove(); refocus(); placeToast(); onClose?.(reason); return; }
    el.classList.add('out'); dim.classList.add('out');
    /* 出ているトーストは、すぐに下のシート(なければ決まりの位置)の上へ移す */
    placeToast();
    /* 画面が替わるときは、知らせるのはすぐ(次の画面を作る前)、消すのは下がりきってから */
    if (reason === 'route') { onClose?.(reason); setTimeout(remove, 200); return; }
    refocus();
    setTimeout(() => { remove(); onClose?.(reason); }, 200);
  }
  /* せり上がっている途中(開いて 0.35 秒まで)に地を押しても閉じない(ボタンを素早く2回押したとき、2回目で
     開いたばかりのシートが閉じてしまわないように。つまみを引いて閉じるときは、それより後になる) */
  const t0 = performance.now();
  dim.addEventListener('click', () => { if (performance.now() - t0 > 350) close('cancel'); });
  el.addEventListener('click', e => { if (e.target.closest('[data-sheet-close]')) close('cancel'); });
  sheets.push(sheet);
  el.focus({ preventScroll: true });
  placeToast();
  return sheet;
}
/* 開いているシートをすべて閉じる(画面が替わるときに main.js が呼ぶ。animate で下がって消える動きを見せる) */
export function closeSheets(reason = 'route', animate = false) {
  [...sheets].reverse().forEach(s => s.close(reason, animate));
}
/* Esc で閉じる・Tab をシートの中で回す(いちばん上のシートだけ。画面の keydown より先に受け取る) */
addEventListener('keydown', e => {
  const top = sheets[sheets.length - 1];
  if (!top) return;
  if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); top.close('cancel'); return; }
  if (e.key !== 'Tab') return;
  const f = [...top.el.querySelectorAll(FOCUSABLE)].filter(n => n.getClientRects().length);
  if (!f.length) { e.preventDefault(); top.el.focus(); return; }
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
}, true);

/* ---- 外部サイトへ移る前の確認シート ----
   data-ext="行き先の名前" の付いた所を押すと、main.js がこれを呼ぶ(画面の JS から openExt('行き先') と呼んでもよい)。
   「開く」を押しても、再現モックなのでアプリの外には出ず、その旨をトーストで伝える
   (文言は、電話のボタンの「このモックからは電話をかけません」(アカウント・ログイン)とそろえる) */
let extSeq = 0;
export function openExt(name) {
  const n = ++extSeq;
  const sheet = openSheet({
    cls: 'ext-sheet', labelledby: `ext-h${n}`, describedby: `ext-p${n}`,
    html: `<div class="ext-body">
      <h2 class="sheet-ttl" id="ext-h${n}">外部サイトへ移動します</h2>
      <p class="ext-to">${icon('ext')}<b>${esc(name)}</b></p>
      <p class="ext-note" id="ext-p${n}">ブラウザが開きます。<wbr>D-Portに戻るときは、<wbr>ブラウザを閉じてください。</p>
      <div class="ext-btns">
        <button type="button" class="btn btn-white" data-sheet-close>キャンセル</button>
        <button type="button" class="btn btn-red" data-ext-go>開く</button>
      </div>
    </div>`,
  });
  sheet.el.querySelector('[data-ext-go]').addEventListener('click', () => {
    sheet.close('ok');
    toast('このモックからは外部サイトを開きません');
  });
  return sheet;
}

/* ---- 戻る ----
   goBack(fallback): このアプリの中に戻れる履歴があればブラウザの戻ると同じ動きをし、
   なければ(URL を直接開いたときなど)fallback の画面へ置き換えて移る。画面の「‹」ボタンに使う。
   履歴の深さは main.js が history.state.d に書いておく(0 = このアプリで最初に開いた所) */
export function goBack(fallback = '#/home') {
  if ((history.state?.d ?? 0) > 0) history.back();
  else location.replace(fallback);
}

/* ---- いちばん上へ ----
   いま出ている画面の縦に動く部分(.scr-body)を、いちばん上まで戻す。
   選ばれている下のタブをもう一度押したときと、画面上のステータスバーの所を押したときに使う(main.js) */
export function toTop() {
  const b = document.querySelector('#view .scr-body');
  if (b && b.scrollTop > 0) b.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
}
