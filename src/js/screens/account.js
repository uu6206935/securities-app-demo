/* account.js — アカウント(下のタブ「アカウント」)
   #/account            名前と「設定一覧」ボタン、連携サービスのカード(大和証券・大和ネクスト銀行・DAIWA LIFEPLAN)
   #/account/add        連携サービスを追加(連携するとアカウント画面にカードが増える)
   #/account/settings   設定一覧
   #/account/profile    お客様情報        #/account/passkey   パスキー（生体認証）の管理
   #/account/history    ログイン履歴      #/account/notify    通知設定
   #/account/display    表示設定          #/account/faq       よくあるご質問
   #/account/about      アプリについて    #/account/licenses  オープンソースライセンス
   #/account/terms      利用規約          #/account/privacy   プライバシーポリシー
   #/account/send       利用者情報の外部送信について
   連携の解除・並び順・パスキーはこのモジュールの変数で覚え(ログアウトで消す)、
   通知設定と文字の大きさは端末の設定なので localStorage に覚える(ログアウトしても残る) */
import { tabbar, icon, esc, toast, openSheet as uiSheet } from '../ui.js';
import { USER, LINKS, LINK_MORE, DOCS } from '../data.js';
import { setAuth, signedUp } from '../store.js';
import { reset as resetNotice } from './notice.js';

/* このアプリの「今日」と、いまのログインの時刻(ホームの「前回ログイン日比 2025/4/30」の次の日の朝にログインしている、という設定)。
   日付は、ホーム・お知らせと同じく月日の頭に0を付けない形(2025/5/1 8:12) */
const TODAY = '2025/5/1', NOW = '2025/5/1 8:12', LAST = '2025/4/30 21:35';
/* アプリの版(お知らせ「アプリの新しいバージョン（ver.2.4.0）を公開しました」2025/4/14 と合わせる。ビルドは公開の前) */
const VERSION = '2.4.0', BUILD = '2025041001', RELEASED = '2025/4/14';

/* ---- この画面だけで使うアイコン(24×24) ---- */
/* 歯車：ほぼ丸い外形に、短く丸い歯が6つ + 中の黒丸(山を平らにして、とがらせない) */
const GEAR = (() => {
  const pts = [];
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * Math.PI * 2, c = Math.cos(6 * t), r = 7.5 + 1.3 * Math.sign(c) * Math.abs(c) ** 0.6;
    pts.push(`${(12 + r * Math.sin(t)).toFixed(2)},${(12 - r * Math.cos(t)).toFixed(2)}`);
  }
  return `<path d="M${pts.join('L')}z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>`;
})();
const L = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
const SVG = {
  person: '<circle cx="12" cy="8.4" r="3.1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.9 18.4c0-2.5 3-4.1 7.1-4.1s7.1 1.6 7.1 4.1c0 .7-.5 1.1-1.1 1.1H6c-.6 0-1.1-.4-1.1-1.1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  gear: GEAR,
  /* 「↓↑」並び替え(矢じりは塗りの三角) */
  sort: '<path d="M7 5v10M17 19V9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3.9 14h6.2L7 18.8zM13.9 10h6.2L17 5.2z" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/>',
  /* 連携の解除(右上と左下のかぎ形の鎖に、斜線) */
  unlink: '<path d="M13 7.8l1.9-1.9a3.4 3.4 0 0 1 4.8 4.8l-1.9 1.9M11 16.2l-1.9 1.9a3.4 3.4 0 0 1-4.8-4.8l1.9-1.9M3.8 3.8l16.4 16.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  /* 外部リンク(角の丸い箱 + 右上へ斜めの線と、塗りの小さな矢じり) */
  ext: '<path d="M11 5H7.5A2.5 2.5 0 0 0 5 7.5v9A2.5 2.5 0 0 0 7.5 19h9a2.5 2.5 0 0 0 2.5-2.5V13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M10.5 13.5 18 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M14 5h5v5z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>',
  /* 並び替えのつまみ(三本線) */
  grip: '<path d="M5 8h14M5 12h14M5 16h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  check: '<path d="M5 12.5l4.4 4.4L19 7.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  /* 設定一覧の行頭 */
  key: '<circle cx="7.6" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.2 12h9M18 12v3.6M21 12v2.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  help: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9.5 9.6a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.1-2.5 3.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="17" r="1.1" fill="currentColor"/>',
  doc: '<path d="M6.5 3.8h7.4l4 4v12.4h-11.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.6 4v4h4M9.2 12.4h5.6M9.2 15.8h5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  shield: `<path d="M12 3.4 5.2 6v5.4c0 4.3 2.9 7.6 6.8 9.2 3.9-1.6 6.8-4.9 6.8-9.2V6z" ${L}/><path d="M9.2 12.1l2 2 3.8-3.9" ${L}/>`,
  /* 外部送信(紙飛行機) */
  send: `<path d="M20.6 3.6 3.4 10.3l6.9 3 3 6.9z" ${L}/><path d="M20.6 3.6 10.3 13.3" ${L}/>`,
  text: `<path d="M3.4 18.6 8 6l4.6 12.6M5.1 14.2h5.8" ${L}/><path d="M14.2 18.6l3.1-8.2 3.1 8.2M15.2 16h4.2" ${L}/>`,
  phone: `<rect x="7" y="2.8" width="10" height="18.4" rx="2.4" ${L}/><path d="M10.6 18.2h2.8" ${L}/>`,
  tablet: `<rect x="4.2" y="3.2" width="15.6" height="17.6" rx="2.2" ${L}/><path d="M10.6 18h2.8" ${L}/>`,
  call: `<path d="M6.8 3.9h2.5l1.4 4-1.9 1.4a10.8 10.8 0 0 0 5.9 5.9l1.4-1.9 4 1.4v2.5a2 2 0 0 1-2.1 2C10.6 18.8 5.2 13.4 4.8 6a2 2 0 0 1 2-2.1z" ${L}/>`,
  /* 顔認証(四隅の枠と顔。ログイン画面のものを 24 の大きさに) */
  face: '<g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.6 8.2V5.4a2.8 2.8 0 0 1 2.8-2.8h2.8M15.8 2.6h2.8a2.8 2.8 0 0 1 2.8 2.8v2.8M21.4 15.8v2.8a2.8 2.8 0 0 1-2.8 2.8h-2.8M8.2 21.4H5.4a2.8 2.8 0 0 1-2.8-2.8v-2.8"/><path d="M8.4 9v2M15.6 9v2M12.2 8.8v3.8q0 .8-.8.8h-.6M8.8 15.6q3.2 2.8 6.4 0"/></g>',
  /* 連携サービスのマーク */
  sec: `<path d="M4 19.6h16M6.6 16.4v-3.6M10.2 16.4V9.4M13.8 16.4v-5M17.4 16.4V5.6" ${L} stroke-width="2"/>`,
  bank: `<path d="M3.6 9.2 12 4.4l8.4 4.8z" ${L}/><path d="M6 11.2v5.6M10 11.2v5.6M14 11.2v5.6M18 11.2v5.6M3.6 19.6h16.8" ${L}/>`,
  plan: `<path d="M12 20.4v-8.2M12 12.2c0-4.2 2.9-6.8 7.2-6.8 0 4.2-2.9 6.8-7.2 6.8zM12 14.6c0-3.2-2.3-5.2-5.6-5.2 0 3.2 2.3 5.2 5.6 5.2z" ${L}/>`,
  pension: `<ellipse cx="12" cy="6.8" rx="6.6" ry="2.6" ${L}/><path d="M5.4 6.8v4.6c0 1.4 3 2.6 6.6 2.6s6.6-1.2 6.6-2.6V6.8M5.4 11.4v4.8c0 1.4 3 2.6 6.6 2.6s6.6-1.2 6.6-2.6v-4.8" ${L}/>`,
  okc: `<circle cx="12" cy="12" r="8.6" ${L}/><path d="M8.2 12.2l2.6 2.6 5-5.2" ${L}/>`,
  lock: `<rect x="5.6" y="10.4" width="12.8" height="9.6" rx="2" ${L}/><path d="M8.6 10.4V8a3.4 3.4 0 0 1 6.8 0v2.4" ${L}/>`,
};
const svg = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${SVG[name] || ''}</svg>`;
/* ui.js にあるものはそちらを、無いものはこの画面のものを使う */
const ic = (name, cls = '') => SVG[name] ? svg(name, cls) : icon(name, cls);

/* 参考画像で DAIWA LIFEPLAN のカードの下(下のタブに隠れる所)に見える、もう1つの枠 */
const EXTRA = { 'DAIWA LIFEPLAN': ['ライフプランシミュレーション'] };

/* ---- 画面の中で覚えておくこと(ログアウトで消す) ---- */
let off = {};        // 連携を解除したサービス名 → true(参考画像の3つ。カードは残して「未連携」にする)
let added = [];      // 「連携サービスを追加」から連携したサービス名(連携した順。解除するとカードごと消える)
let since = {};      // このアプリの中で連携し直したサービス名 → 連携した日
let order = {};      // サービス名 → リンクの並び順(並び替えの結果)
let editing = null;  // 並び替え中のサービス名
let editFrom = '';   // 並び替えを始めたときの並び(「完了」で変わったかを見る)

/* パスキー(登録日はお知らせ「パスキー認証によるログインに対応しました」2025/4/15 以降。最終利用はログイン履歴と合わせる)。
   2台目は仕事用の iPhone SE(新規登録の画面に「タブレット端末は動作保証の対象外」とあるので、タブレットにはしない) */
const KEYS0 = [
  { id: 1, name: 'iPhone 15 Pro', dev: 'phone', how: 'Face ID', me: true, reg: '2025/4/15', last: NOW },
  { id: 2, name: 'iPhone SE（第3世代）', dev: 'phone', how: 'Touch ID', reg: '2025/4/20', last: '2025/4/29 9:41' },
];
let keys = KEYS0.map(k => ({ ...k }));
const KEY_MAX = 5;
let synced = false;  // 新規登録で作ったパスキーを、一覧に入れたか(下の syncSignup)

/* ---- ログアウトするまで覚えること(解除・追加・並び順・パスキー) ----
   お知らせの既読と同じく、再読み込みしても残るよう、このタブを閉じるまでブラウザに覚えさせる
   (保存できない設定のときは、開いている間だけ覚える)。読み込んだ値は形を確かめ、おかしなものは捨てる */
const SS_KEY = 'dport.account.v1';
function saveSession() {
  try { sessionStorage.setItem(SS_KEY, JSON.stringify({ off, added, since, order, keys, synced })); } catch { /* 開いている間だけ覚える */ }
}
function loadSession() {
  let v;
  try { v = JSON.parse(sessionStorage.getItem(SS_KEY)); } catch { return; }
  if (!v || typeof v !== 'object') return;
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  /* 前の版で覚えた日付(2025/05/01 08:12 の形)は、頭の0を外して今の形にそろえる */
  const unpad = d => d.replace(/\/0(\d)/g, '/$1').replace(/ 0(\d):/, ' $1:');
  if (obj(v.off)) off = Object.fromEntries(Object.keys(v.off).filter(n => LINKS.some(s => s.name === n && s.action === 'unlink')).map(n => [n, true]));
  if (Array.isArray(v.added)) added = v.added.filter((n, i, a) => LINK_MORE.some(s => s.name === n) && a.indexOf(n) === i);
  if (obj(v.since)) since = Object.fromEntries(Object.entries(v.since).filter(([, d]) => /^\d{4}\/\d{1,2}\/\d{1,2}$/.test(d)).map(([n, d]) => [n, unpad(d)]));
  /* 並び順は、もとの項目を並べ替えたものだけ受け取る */
  if (obj(v.order)) order = Object.fromEntries(Object.entries(v.order).filter(([n, list]) => {
    const s = [...LINKS, ...LINK_MORE].find(x => x.name === n);
    return s && Array.isArray(list) && list.length === s.items.length && [...list].sort().join('\n') === [...s.items].sort().join('\n');
  }));
  if (Array.isArray(v.keys) && v.keys.length && v.keys.length <= KEY_MAX
    && v.keys.every(k => obj(k) && Number.isInteger(k.id) && ['name', 'how', 'reg', 'last'].every(p => typeof k[p] === 'string') && SVG_DEV.includes(k.dev))) {
    keys = v.keys.map(k => ({ ...k, reg: unpad(k.reg), last: unpad(k.last) }));
  }
  synced = v.synced === true;
}
const SVG_DEV = ['phone', 'tablet'];
loadSession();

/* 新規登録の手順でこの端末のパスキーを作ってログインしたとき(store.js の signedUp)は、一覧の「このデバイス」を
   きょう作ったパスキーにする(いまのログインもそのパスキーで行ったもの)。それまでのこの端末のパスキーは、以前の登録として残す
   (最終利用は前回のログイン。要らなければお客様が削除する。本物のサービスでも、登録し直すと前のものが一覧に残る) */
function syncSignup() {
  if (!signedUp() || synced) return;
  synced = true;
  if (keys.length < KEY_MAX) {
    keys = keys.map(k => k.me ? { ...k, me: false, last: LAST } : k);
    keys.unshift({ id: Math.max(0, ...keys.map(x => x.id)) + 1, name: 'iPhone 15 Pro', dev: 'phone', how: 'Face ID', me: true, reg: TODAY, last: NOW });
  }
  saveSession();
}

/* ---- 端末に覚える設定(通知・文字の大きさ) ---- */
const PREF_KEY = 'dport.account.prefs';
const NOTIFY0 = { push: true, exec: true, cash: true, alert: true, market: false, talk: true, imp: true, promo: false, quiet: false };
const SIZES = ['std', 'lg', 'xl'];
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
    return { text: SIZES.includes(p.text) ? p.text : 'std', notify: { ...NOTIFY0, ...(p.notify || {}), imp: true } };
  } catch { return { text: 'std', notify: { ...NOTIFY0 } }; }
}
let prefs = loadPrefs();
const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch {} };

/* 文字の大きさ：<html data-ac-text="lg|xl"> を付け、account.css が画面(下のタブ以外)を拡大する
   (端末の「文字を大きく」と同じく、幅の狭い画面として組み直される。幅の狭い端末では倍率を抑える) */
function applyText() {
  if (prefs.text === 'std') delete document.documentElement.dataset.acText;
  else document.documentElement.dataset.acText = prefs.text;
}
applyText();

/* 金額を隠す：ホームの目のアイコンと同じところ(localStorage)を読み書きする */
const HIDE_KEY = 'dport.home.hide';
function loadHide() {
  try { return { total: false, goal: false, ...JSON.parse(localStorage.getItem(HIDE_KEY) || '{}') }; }
  catch { return { total: false, goal: false }; }
}
const saveHide = h => { try { localStorage.setItem(HIDE_KEY, JSON.stringify(h)); } catch {} };

/* ---- 戻るボタン ----
   アプリの中のリンク(アカウントの各ページのほか、お知らせの関連リンク・「通知の設定」など)で開いたときは、
   そのページの履歴(history.state)に、来た元の URL(acFrom)・その画面の名前(acLabel)・下のタブ(acTab)を書いておき、
   「‹」をブラウザの戻ると同じ動きにする(積むと、そのあと端末の戻るで元のページに戻ってしまうため)。
   お知らせから開いたページは、下のタブもお知らせのまま(iPhone のアプリと同じく、開いたタブの中に画面が重なる)。
   リンクを押したときに、押した画面の URL・見出し・選ばれている下のタブを覚え、次に作るページで使う。
   直前の URL は hashchange で覚える(このモジュールは main.js より先に読まれるので、画面の切り替えより前に届く) */
let opener = null, prevHash = '';
addEventListener('hashchange', e => { prevHash = new URL(e.oldURL).hash; });
const TABS = ['home', 'assets', 'market', 'account', 'notice'];
document.addEventListener('click', e => {
  /* 下のタブと「‹」は来た元にしない。画面が自分で受け持ったリンク(戻るとして動かすもの)も除く */
  const a = e.target instanceof Element && e.target.closest('#view a[href^="#/account/"]');
  if (!a || e.defaultPrevented || a.closest('.tabbar') || a.matches('.ac-back') || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const scr = a.closest('.scr');
  const h1 = (scr?.querySelector('h1')?.textContent || '').replace(/\s+/g, ' ').trim();
  opener = {
    hash: location.hash,
    tab: scr?.querySelector('.tabbar a.on')?.dataset.tab || 'account',
    label: h1 && h1.length <= 12 ? h1 : '前の画面',  // 長い見出しは画面の名前にならないので使わない
  };
});
const TITLE = {
  '': 'アカウント', add: '連携サービスを追加', settings: '設定一覧', profile: 'お客様情報', passkey: 'パスキーの管理',
  history: 'ログイン履歴', notify: '通知設定', display: '表示設定', faq: 'よくあるご質問', about: 'アプリについて',
  licenses: 'オープンソースライセンス', terms: '利用規約', privacy: 'プライバシーポリシー', send: '外部送信について',
};
/* ページ → 戻り先(最初のものが決まりの戻り先。ほかは、そこから開いたときだけ戻る) */
const PARENT = {
  add: ['', 'settings'], settings: [''], profile: ['settings'], passkey: ['settings', 'history'], history: ['settings'],
  notify: ['settings'], display: ['settings'], faq: ['settings'], about: ['settings'], licenses: ['about'],
  terms: ['settings', 'about'], privacy: ['settings', 'about'], send: ['about'],
};
const hashOf = p => '#/account' + (p ? '/' + p : '');
/* 戻り先 { href, label(読み上げの「〜に戻る」), canBack(ブラウザの戻ると同じにするか), tab(下のタブ) } */
function backOf(page) {
  const st = history.state || {}, from = st.acFrom;
  const tab = TABS.includes(st.acTab) ? st.acTab : 'account';
  const hit = PARENT[page].find(p => hashOf(p) === from);
  if (hit !== undefined) return { href: hashOf(hit), label: TITLE[hit], canBack: true, tab };
  /* アカウントの外(お知らせなど)から開いたとき：その画面へ戻る */
  if (from && !from.startsWith('#/account') && (st.d ?? 0) > 0) return { href: from, label: st.acLabel || '前の画面', canBack: true, tab };
  /* URL を直接開いたとき・決まっていない所から来たとき：決まりの戻り先(積んで移る) */
  const to = PARENT[page][0];
  return { href: hashOf(to), label: TITLE[to], canBack: false, tab: 'account' };
}

/* ---- 連携サービス ---- */
const ALL = [...LINKS, ...LINK_MORE];
const svc = name => ALL.find(s => s.name === name);
const isMore = s => LINK_MORE.includes(s);
const linked = s => isMore(s) ? added.includes(s.name) : !off[s.name];
const items = s => order[s.name] || s.items;
const sinceOf = s => since[s.name] || s.since;
/* アカウント画面に出すカード：参考画像の3つ + 追加で連携したもの */
const shown = () => [...LINKS, ...added.map(svc)];
/* ほかの画面(ホームの「連携サービス」のタイルなど)から、いま連携しているかを見るとき用。解除・未連携なら false */
export const isLinked = name => { const s = svc(name); return !!s && linked(s); };

/* リンクの枠(角丸の細い枠の中に行が並ぶ)。押すと外部サイトへ(共通のシート)。
   未連携のときは灰色にして、押すと連携の確認を出す。並び替え中は、右のつまみを押したまま上下か、つまみで ↑↓キー */
function linkBox(s, list, sortable) {
  const isOff = !linked(s);
  return `<ul class="ac-links${sortable ? ' editing' : ''}${isOff ? ' off' : ''}" data-svc="${esc(s.name)}">${list.map(t => sortable
    ? `<li data-item="${esc(t)}"><span class="tx">${esc(t)}</span><button type="button" class="ac-grip" aria-label="${esc(t)}を並び替える（上下の矢印キーで移動）">${svg('grip')}</button></li>`
    : isOff
      ? `<li><button type="button" class="ac-go" data-act="link" aria-label="${esc(t)}（未連携。押すと連携します）"><span class="tx">${esc(t)}</span>${svg('ext')}</button></li>`
      : `<li><button type="button" class="ac-go" data-ext="${esc(t)}"><span class="tx">${esc(t)}</span>${svg('ext')}</button></li>`).join('')}</ul>`;
}

/* 右上の小さなボタン(編集 / 完了 / 解除 / 連携する) */
function actionBtn(s) {
  if (!linked(s)) return `<button type="button" class="btn-sm ac-act" data-act="link">${icon('link')}<span>連携する</span></button>`;
  if (s.action === 'edit') return editing === s.name
    ? `<button type="button" class="btn-sm ac-act done" data-act="done">${svg('check')}<span>完了</span></button>`
    : `<button type="button" class="btn-sm ac-act" data-act="edit">${svg('sort')}<span>編集</span></button>`;
  if (s.action === 'unlink') return `<button type="button" class="btn-sm ac-act" data-act="unlink">${svg('unlink')}<span>解除</span></button>`;
  return '';
}

/* 連携サービス1件のカード */
function svcCard(s) {
  const isOff = !linked(s), btn = actionBtn(s), ed = editing === s.name;
  const changed = ed && items(s).join('\n') !== s.items.join('\n');
  return `<li class="card ac-card" data-svc="${esc(s.name)}">
    <h2 class="ac-name${/^[\x20-\x7e]+$/.test(s.name) ? ' latin' : ''}">${esc(s.name)}<button type="button" class="ac-i" data-act="info" aria-label="${esc(s.name)}について">${icon('info')}</button></h2>
    <div class="ac-state${btn ? ' has-btn' : ''}"><span class="st${isOff ? ' off' : ''}"><i></i>${isOff ? '未連携' : esc(s.state)}</span>${btn}</div>
    ${ed ? `<p class="ac-hint">右の${svg('grip')}を押したまま上下に動かすと、並び順を変えられます</p>` : ''}
    ${linkBox(s, items(s), ed)}
    ${ed ? `<button type="button" class="ac-reset" data-act="reset"${changed ? '' : ' disabled'}>はじめの並びに戻す</button>` : ''}
    ${(EXTRA[s.name] || []).map(t => linkBox(s, [t], false)).join('')}
  </li>`;
}

const cards = () => shown().map(svcCard).join('');

function mainPage() {
  /* 上の帯(.ac-sb)は地と同じ色。縦に動かしたとき、カードがステータスバーの下にもぐるように */
  return `<section class="scr ac">
    <div class="scr-head ac-sb"></div>
    <div class="scr-body ac-body">
      <div class="ac-head">
        <h1 class="ac-user">${svg('person')}<span>${esc(USER.name)}</span></h1>
        <a class="ac-set" href="#/account/settings">${svg('gear')}<span>設定一覧</span></a>
      </div>
      <ul class="ac-list">${cards()}</ul>
      <a class="btn btn-white ac-add" href="#/account/add">${icon('plus')}<span>連携サービスを追加</span></a>
    </div>
    ${tabbar('account')}
  </section>`;
}

/* ---- 下から出すシート(確認・説明で使う) ----
   共通のシート(ui.js の openSheet)に、見出し・説明・ボタン2つ(決定 / キャンセル)を入れて出す。
   ok を渡さなければ「閉じる」だけ。決定を押したら、シートを閉じてから onOk を呼ぶ
   (開いている間は後ろの画面が触れない状態なので、閉じてから描き直してフォーカスを移すため)。
   busy を渡すと、決定を押したあと work(Promise を返す)が終わるまでボタンを止めて busy の文言を出し、終わったら閉じて onOk */
let sheetSeq = 0;
function openSheet(sec, { title, text = '', body = '', ok, okClass = 'btn-red', cancel = 'キャンセル', onOk, busy, work, cls = '' }) {
  const n = ++sheetSeq;
  /* 前の操作の一言(「連携を解除しました」など)がまだ出ていたら消す。トーストはシートより手前に出るので、
     残っているとシートの決定ボタンに重なってしまう */
  document.querySelector('#app > .toast.show')?.classList.remove('show');
  const sheet = uiSheet({
    cls: `ac-sheet ${cls}`, labelledby: `ac-sheet-h${n}`,
    html: `<div class="ac-sheet-in">
        <h2 id="ac-sheet-h${n}">${esc(title)}</h2>
        ${text ? `<p class="ac-sheet-p">${text}</p>` : ''}${body}
      </div>
      <div class="ac-sheet-btns">
        ${ok ? `<button type="button" class="btn ${okClass}" data-sheet="ok">${esc(ok)}</button>` : ''}
        <button type="button" class="btn btn-white" data-sheet-close>${esc(cancel)}</button>
      </div>`,
  });
  const okBtn = sheet.el.querySelector('[data-sheet="ok"]');
  okBtn?.addEventListener('click', async () => {
    if (!busy) { sheet.close('ok'); onOk && onOk(); return; }
    /* 処理中：ボタンを止め、文言を替える(地を押しても閉じないようにする) */
    sheet.el.classList.add('busy');
    sheet.el.setAttribute('aria-busy', 'true');
    sheet.el.previousElementSibling?.classList.add('ac-hold');
    sheet.el.querySelectorAll('button').forEach(x => { x.disabled = true; });
    okBtn.innerHTML = `<span class="ac-spin" aria-hidden="true"></span>${esc(busy)}`;
    await work();
    if (!sec.isConnected) return;  // 待っている間に別の画面へ移っていたら何もしない
    sheet.close('ok');
    onOk && onOk();
  });
  return sheet;
}
const wait = ms => new Promise(r => setTimeout(r, ms));

/* 連携する：連携で使う情報を見せて同意をもらい、連携の処理(見本の待ち時間)をしてから連携中にする */
function linkFlow(sec, s, after) {
  openSheet(sec, {
    title: `${s.name}と連携しますか？`,
    body: `<p class="ac-sheet-p">連携すると、次の情報をD-Portで利用します。</p>
      <ul class="ac-bul">${s.share.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <p class="ac-sheet-note">連携はいつでも、アカウント画面の「解除」から取りやめることができます。</p>`,
    ok: '同意して連携する', busy: '連携しています…', work: () => wait(900),
    onOk: () => {
      if (isMore(s)) { if (!added.includes(s.name)) added.push(s.name); }
      else delete off[s.name];
      since[s.name] = TODAY;
      saveSession();
      after && after();
      toast(`${s.name}と連携しました`);
    },
  });
}
/* 解除：確認してから未連携にする(追加したサービスはカードごと消す) */
function unlinkFlow(sec, s, after) {
  openSheet(sec, {
    title: `${s.name}との連携を解除しますか？`,
    text: '解除すると、このアプリから' + esc(s.name) + 'のサービスを開けなくなります。あとからもう一度連携することができます。',
    ok: '解除する',
    onOk: () => {
      if (isMore(s)) added = added.filter(n => n !== s.name);
      else off[s.name] = true;
      delete since[s.name]; delete order[s.name];
      if (editing === s.name) editing = null;
      saveSession();
      after && after();
      toast('連携を解除しました');
    },
  });
}
/* ⓘ：サービスの説明と、連携の状態(連携日・連携している口座) */
function infoSheet(sec, s, after) {
  const on = linked(s);
  const rows = on ? [['状態', '<span class="ac-on">連携中</span>'], ['連携日', esc(sinceOf(s))], [esc(s.ref[0]), esc(s.ref[1])]] : [['状態', '未連携']];
  openSheet(sec, {
    title: s.name,
    body: `<p class="ac-sheet-p">${esc(s.about)}</p>
      <dl class="ac-dl">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>`,
    ok: on ? null : '連携する', okClass: 'btn-red', cancel: '閉じる',
    onOk: () => linkFlow(sec, s, after),
  });
}

/* ---- 並び替え(つまみを押したまま上下に動かす) ----
   つかんだ行は DOM から外さず、となりの行のほうを前後に入れ替える(外すと指やマウスの追いかけが切れるため)。
   動きと離したことは window で受け取り、離した・取り消された・追いかけが切れた のどれでも1回だけ終わらせる */
function startDrag(e, grip, onEnd) {
  const li = grip.closest('li'), ul = li.parentElement, id = e.pointerId;
  e.preventDefault();
  try { grip.setPointerCapture(id); } catch {}
  li.classList.add('drag');
  const mid = el => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
  const move = ev => {
    if (ev.pointerId !== id) return;
    for (let k = ul.children.length; k > 0; k--) {  // 速く動かして何行もまたいだときは、追いつくまで入れ替える
      const prev = li.previousElementSibling, next = li.nextElementSibling;
      if (prev && ev.clientY < mid(prev)) li.after(prev);
      else if (next && ev.clientY > mid(next)) li.before(next);
      else break;
    }
  };
  const up = ev => {
    if (ev.pointerId !== id) return;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    grip.removeEventListener('lostpointercapture', up);
    li.classList.remove('drag');
    order[ul.dataset.svc] = [...ul.children].map(x => x.dataset.item);
    saveSession();
    onEnd(ul.dataset.svc);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  grip.addEventListener('lostpointercapture', up);
}

function mountMain(root) {
  const sec = root.querySelector('.ac');
  const list = sec.querySelector('.ac-list');
  /* 描き直すと押したボタンが消えるので、そのカードの右上のボタン(完了・連携する など)にフォーカスを移す。
     カードごと消えたとき(追加したサービスの解除)は「連携サービスを追加」へ */
  const redraw = name => {
    list.innerHTML = cards();
    (list.querySelector(`.ac-card[data-svc="${CSS.escape(name)}"] .ac-act`) || sec.querySelector('.ac-add'))?.focus({ preventScroll: true });
  };
  /* 並べ替えたら「はじめの並びに戻す」を押せるようにする */
  const syncReset = name => {
    const s = svc(name), b = list.querySelector(`.ac-card[data-svc="${CSS.escape(name)}"] .ac-reset`);
    if (b) b.disabled = items(s).join('\n') === s.items.join('\n');
  };
  list.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const name = b.closest('.ac-card').dataset.svc, s = svc(name);
    const act = b.dataset.act;
    if (act === 'edit') { editing = name; editFrom = items(s).join('\n'); redraw(name); }
    else if (act === 'done') {
      editing = null; redraw(name);
      if (items(s).join('\n') !== editFrom) toast('並び順を保存しました');  // 並びが変わった時だけ
    }
    else if (act === 'reset') { delete order[name]; saveSession(); redraw(name); list.querySelector(`.ac-card[data-svc="${CSS.escape(name)}"] .ac-grip`)?.focus({ preventScroll: true }); }
    else if (act === 'info') infoSheet(sec, s, () => redraw(name));
    else if (act === 'link') linkFlow(sec, s, () => redraw(name));
    else if (act === 'unlink') unlinkFlow(sec, s, () => redraw(name));
  });
  list.addEventListener('pointerdown', e => {
    const g = e.target.closest('.ac-grip'); if (g) startDrag(e, g, syncReset);
  });
  /* キーボードでの並び替え：つまみで ↑↓キーを押すと、となりの行と入れ替える(つまみのフォーカスはそのまま) */
  list.addEventListener('keydown', e => {
    const g = e.target.closest('.ac-grip'); if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const li = g.closest('li'), ul = li.parentElement;
    const up = e.key === 'ArrowUp', to = up ? li.previousElementSibling : li.nextElementSibling;
    if (!to) return;
    if (up) li.after(to); else li.before(to);
    g.focus({ preventScroll: true });
    order[ul.dataset.svc] = [...ul.children].map(x => x.dataset.item);
    saveSession();
    syncReset(ul.dataset.svc);
  });
}

/* ---- サブページの共通の外枠(上に「‹」と小さな見出し、下に下のタブ。お知らせから開いたときは、お知らせのタブを選んだまま) ---- */
function subPage(page, body, cls = '') {
  const b = backOf(page);
  return `<section class="scr ac ac-sub ${cls}" data-page="${page}">
    <div class="scr-head ac-bar">
      <a class="ac-back" href="${b.href}" aria-label="${esc(b.label)}に戻る">${icon('chevl')}</a>
      <h1 class="scr-title">${esc(TITLE[page])}</h1>
    </div>
    <div class="scr-body ac-sbody">${body}</div>
    ${tabbar(b.tab)}
  </section>`;
}
function mountBack(sec, page) {
  if (backOf(page).canBack) sec.querySelector('.ac-back').addEventListener('click', e => { e.preventDefault(); history.back(); });
}

/* 行(設定一覧などの白いカードの中の1行) */
const head = (ic0, label, sub) => `${ic0 ? ic(ic0) : ''}<span class="lb">${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
const goRow = (href, ic0, label, val = '', sub = '') =>
  `<li><a class="ac-row" href="${href}">${head(ic0, label, sub)}${val ? `<span class="val">${esc(val)}</span>` : ''}${icon('chevr', 'chev')}</a></li>`;
const extRow = (to, ic0, label, sub = '') =>
  `<li><button type="button" class="ac-row" data-ext="${esc(to)}">${head(ic0, label, sub)}${svg('ext', 'ext')}</button></li>`;
/* 値の終わりが「）」などの閉じかっこのときは、かっこの右の空き(半文字ぶん)を詰めて、ほかの値と右端をそろえる */
const flushEnd = v => v.replace(/([）」』】〕］])((?:<\/[a-z]+>)*)$/, '<span class="pe">$1</span>$2');
const kvRow = (k, v, cls = '') => `<li class="ac-kv ${cls}"><span class="k">${esc(k)}</span><span class="v">${flushEnd(v)}</span></li>`;
const tgl = on => `<span class="ac-tg${on ? ' on' : ''}" aria-hidden="true"><i></i></span>`;

/* ---- 設定一覧 ---- */
const SIZE_NAME = { std: '標準', lg: '大きめ', xl: '特大' };
function settingsPage() {
  const n = prefs.notify;
  const body = `
    <a class="card ac-me" href="#/account/profile">
      <span class="ac-me-ic">${svg('person')}</span>
      <span class="ac-me-tx"><b>${esc(USER.name)} 様</b><small class="num">${esc(USER.branch)}　口座番号 ${esc(USER.acct)}</small></span>
      ${icon('chevr', 'chev')}
    </a>
    <h2 class="ac-sh">セキュリティ</h2>
    <ul class="card ac-group">
      ${goRow('#/account/passkey', 'key', 'パスキー（生体認証）の管理', '', `登録済み ${keys.length}件`)}
      ${goRow('#/account/history', 'clock', 'ログイン履歴', '', `前回ログイン ${HISTORY.find(h => !h.now && !h.ng).at}`)}
    </ul>
    <h2 class="ac-sh">アプリの設定</h2>
    <ul class="card ac-group">
      ${goRow('#/account/notify', 'bell', '通知設定', n.push ? 'オン' : 'オフ')}
      ${goRow('#/account/display', 'text', '表示設定', `文字 ${SIZE_NAME[prefs.text]}`)}
    </ul>
    <h2 class="ac-sh">連携</h2>
    <ul class="card ac-group">
      ${goRow('#/account', 'link', '連携サービスの管理', `${ALL.filter(linked).length}件 連携中`)}
    </ul>
    <h2 class="ac-sh">サポート</h2>
    <ul class="card ac-group">
      ${goRow('#/account/faq', 'help', 'よくあるご質問・お問い合わせ')}
      ${goRow('#/account/terms', 'doc', '利用規約')}
      ${goRow('#/account/privacy', 'shield', 'プライバシーポリシー')}
      ${goRow('#/account/about', 'info', 'アプリについて', `ver.${VERSION}`)}
    </ul>
    <ul class="card ac-group ac-gap"><li><button type="button" class="ac-row ac-logout" data-act="logout">ログアウト</button></li></ul>
    <p class="ac-copy"><span class="num">D-Port ver.${VERSION}</span><span>非公式のUI再現モック(大和証券とは関係ありません)</span></p>`;
  return subPage('settings', body, 'ac-settings');
}

/* ログアウトしたら、この画面とお知らせで覚えていたこと(解除・並び順・パスキー・既読など)を消す。
   通知設定と文字の大きさは端末の設定なので残す。ログインし直すまで、ログインしてから見る画面は出さない(store.js・main.js) */
function resetAll() {
  off = {}; added = []; since = {}; order = {}; editing = null;
  keys = KEYS0.map(k => ({ ...k })); synced = false;
  try { sessionStorage.removeItem(SS_KEY); } catch { /* 覚えていなければ何もしない */ }
  hFilter = 'all';
  resetNotice();
  setAuth('out');
}

function mountSettings(sec) {
  /* アカウント画面から開いた設定一覧なら、「連携サービスの管理」は戻ると同じにする(同じ画面を履歴に積み重ねない) */
  const b = backOf('settings');
  if (b.canBack && b.href === '#/account') sec.querySelector('a.ac-row[href="#/account"]').addEventListener('click', e => { e.preventDefault(); history.back(); });
  sec.querySelector('.ac-sbody').addEventListener('click', e => {
    if (e.target.closest('[data-act="logout"]')) openSheet(sec, {
      title: 'ログアウトしますか？',
      text: '次回のご利用時は、パスキー認証でもう一度ログインしてください。',
      ok: 'ログアウト',
      /* 履歴を置き換えて移る(積むと、ブラウザの戻るで設定一覧へ戻れてしまう。ほかの履歴へ戻っても、main.js がはじめの画面に置き換える) */
      onOk: () => { resetAll(); location.replace('#/welcome'); toast('ログアウトしました'); },
    });
  });
}

/* ---- 連携サービスを追加 ---- */
function addPage() {
  const row = s => {
    const on = linked(s);
    return `<li class="ac-svc" data-svc="${esc(s.name)}">
      <span class="ac-logo ${s.ic}">${svg(s.ic)}</span>
      <span class="ac-svc-tx">
        <span class="ac-svc-top"><b>${esc(s.name)}</b>${on ? '<span class="ac-on">連携中</span>' : `<button type="button" class="btn-sm ac-act" data-act="link">${icon('link')}<span>連携する</span></button>`}</span>
        <small>${esc(s.about)}</small>
      </span>
    </li>`;
  };
  return subPage('add', `
    <p class="ac-lead">D-Portと連携できる大和証券グループのサービスです。連携すると、各サービスへかんたんにログインでき、資産をまとめて確認できます。</p>
    <h2 class="ac-sh">連携できるサービス</h2>
    <ul class="card ac-group ac-svcs">${ALL.map(row).join('')}</ul>
    <p class="ac-note">連携中のサービスの解除は、アカウント画面の各サービスの「解除」から行えます。大和証券・大和ネクスト銀行は、D-Portのご利用中は解除できません。</p>`, 'ac-addp');
}
function mountAdd(sec) {
  sec.querySelector('.ac-svcs').addEventListener('click', e => {
    const b = e.target.closest('[data-act="link"]'); if (!b) return;
    const s = svc(b.closest('.ac-svc').dataset.svc);
    linkFlow(sec, s, () => {
      const li = sec.querySelector(`.ac-svc[data-svc="${CSS.escape(s.name)}"]`);
      li.querySelector('.ac-act').outerHTML = '<span class="ac-on">連携中</span>';
    });
  });
}

/* ---- お客様情報(一部を伏せて表示) ---- */
function profilePage() {
  const u = USER;
  return subPage('profile', `
    <div class="card ac-prof">
      <span class="ac-me-ic">${svg('person')}</span>
      <div><p class="ac-prof-k">${esc(u.kana)}</p><p class="ac-prof-n">${esc(u.name)} 様</p></div>
    </div>
    <h2 class="ac-sh">ご本人さまの情報</h2>
    <ul class="card ac-group">
      ${kvRow('お名前', esc(u.name))}${kvRow('フリガナ', esc(u.kana))}${kvRow('生年月日', esc(u.birth))}
    </ul>
    <h2 class="ac-sh">ご連絡先</h2>
    <ul class="card ac-group">
      ${kvRow('メールアドレス', esc(u.email))}${kvRow('携帯電話番号', `<span class="num">${esc(u.tel)}</span>`)}
      ${kvRow('ご住所', `${esc(u.zip)}<br>${esc(u.addr)}`)}
    </ul>
    <h2 class="ac-sh">口座の情報</h2>
    <ul class="card ac-group">
      ${kvRow('お取引店', esc(u.branch))}${kvRow('口座番号', `<span class="num">${esc(u.acct)}</span>`)}
      ${kvRow('口座開設日', `<span class="num">${esc(u.opened)}</span>`)}${kvRow('特定口座', esc(u.tokutei))}
      ${kvRow('NISA口座', esc(u.nisa))}${kvRow('マイナンバー', esc(u.mynumber))}${kvRow('入出金口座', esc(u.bank))}
    </ul>
    <p class="ac-note">個人情報を守るため、一部を「*」で伏せて表示しています。住所・電話番号などの変更は、オンライントレードの<span class="nw">「口座情報-各種お手続き」</span>から行えます。</p>
    <button type="button" class="btn btn-white ac-wide" data-ext="オンライントレード（口座情報-各種お手続き）">登録内容を変更する${svg('ext')}</button>`);
}

/* ---- パスキー（生体認証）の管理 ---- */
function keyList() {
  const one = keys.length === 1;
  return keys.map(k => `<li class="ac-key" data-id="${k.id}">
      <span class="ac-key-ic">${svg(k.dev)}</span>
      <span class="ac-key-tx">
        <b>${esc(k.name)}${k.me ? '<span class="ac-badge">このデバイス</span>' : ''}</b>
        <small>${esc(k.how)}　登録日 <span class="num">${esc(k.reg)}</span></small>
        <small>最終利用 <span class="num">${esc(k.last || 'まだ使われていません')}</span></small>
      </span>
      <button type="button" class="btn-sm ac-del" data-act="del"${one ? ' disabled aria-describedby="ac-key-last"' : ''}>削除</button>
    </li>`).join('');
}
function passkeyPage() {
  return subPage('passkey', `
    <div class="card ac-pk-lead">
      <span class="ac-pk-face">${svg('face')}</span>
      <p>パスキーを登録した端末では、パスワードを入力せずに、顔認証や指紋認証でD-Portにログインできます。認証の情報は端末の外に送られません。</p>
    </div>
    <h2 class="ac-sh">登録済みのパスキー<span class="ac-cnt num">${keys.length}/${KEY_MAX}件</span></h2>
    <ul class="card ac-group ac-keys">${keyList()}</ul>
    <p class="ac-note" id="ac-key-last"${keys.length === 1 ? '' : ' hidden'}>パスキーが1件だけのときは削除できません。ログインできなくなるのを防ぐためです。</p>
    <button type="button" class="btn btn-white ac-wide ac-addkey" data-act="add"${keys.length >= KEY_MAX ? ' disabled' : ''}>${icon('plus')}パスキーを追加</button>
    <p class="ac-note">登録できるパスキーは${KEY_MAX}件までです。機種変更のときは、新しい端末でパスキーを登録してから、古い端末のパスキーを削除してください。</p>`);
}
function mountPasskey(sec) {
  const redraw = () => {
    sec.querySelector('.ac-keys').innerHTML = keyList();
    sec.querySelector('.ac-cnt').textContent = `${keys.length}/${KEY_MAX}件`;
    sec.querySelector('#ac-key-last').hidden = keys.length !== 1;
    sec.querySelector('.ac-addkey').disabled = keys.length >= KEY_MAX;
  };
  sec.querySelector('.ac-sbody').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'del') {
      const k = keys.find(x => String(x.id) === b.closest('.ac-key').dataset.id);
      openSheet(sec, {
        title: `「${k.name}」のパスキーを削除しますか？`,
        text: k.me
          ? 'このiPhoneでは、パスキーでログインできなくなります。次回は登録済みのほかの端末でログインするか、このiPhoneでパスキーを登録し直してください。'
          : 'この端末では、パスキーでログインできなくなります。もう一度使うときは、その端末でパスキーを登録し直してください。',
        ok: '削除する',
        onOk: () => { keys = keys.filter(x => x !== k); saveSession(); redraw(); sec.querySelector('.ac-addkey').focus({ preventScroll: true }); toast('パスキーを削除しました'); },
      });
      return;
    }
    if (b.dataset.act === 'add') {
      /* 1台の端末に作れるパスキーは1つ。このiPhoneのものがあれば、ほかの端末での登録のしかたを案内する
         (パスキーのない端末ではログインできないので、新規登録の手順(規約の確認 → 口座の連携 → パスキー登録)で登録する) */
      if (keys.some(x => x.me)) {
        openSheet(sec, {
          title: 'このiPhoneは登録済みです',
          body: `<p class="ac-sheet-p">ほかの端末を追加するときは、その端末で次の手順を行ってください。</p>
            <ol class="ac-steps">
              <li>D-Portをインストールして開く</li>
              <li>はじめの画面で「新規登録」を押す</li>
              <li>規約を確認し、オンライントレードの口座と連携する</li>
              <li>その端末の顔認証・指紋認証でパスキーを登録する</li>
            </ol>`,
          cancel: '閉じる',
        });
        return;
      }
      openSheet(sec, {
        title: 'このiPhoneにパスキーを登録します',
        body: `<div class="ac-face">${svg('face')}</div><p class="ac-sheet-p">Face IDで本人確認を行い、このiPhoneにパスキーを作成します。</p>`,
        ok: 'Face IDで登録する', busy: 'Face IDで確認しています…', cls: 'ac-sheet-face', work: () => wait(1100),
        onOk: () => {
          keys.unshift({ id: Math.max(0, ...keys.map(x => x.id)) + 1, name: 'iPhone 15 Pro', dev: 'phone', how: 'Face ID', me: true, reg: TODAY, last: '' });
          saveSession();
          redraw();
          sec.querySelector('.ac-key .ac-del')?.focus({ preventScroll: true });
          toast('パスキーを登録しました');
        },
      });
    }
  });
}

/* ---- ログイン履歴(新しい順。ホームの「前回ログイン日比 2025/4/30」、パスキーの最終利用と合わせる) ---- */
const HISTORY = [
  { at: NOW, dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都', now: true },
  { at: LAST, dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都' },
  { at: '2025/4/30 12:08', dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都' },
  { at: '2025/4/29 9:41', dev: 'iPhone SE（第3世代）', how: 'Touch ID', area: '東京都' },
  { at: '2025/4/28 22:17', dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都' },
  { at: '2025/4/28 22:16', dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都', ng: '顔認証が一致しませんでした' },
  { at: '2025/4/27 21:04', dev: 'iPhone SE（第3世代）', how: 'Touch ID', area: '東京都' },
  { at: '2025/4/26 10:30', dev: 'iPhone 15 Pro', how: 'Face ID', area: '神奈川県' },
  { at: '2025/4/25 7:55', dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都' },
  { at: '2025/4/22 19:30', dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都' },
  { at: '2025/4/20 10:02', dev: 'iPhone SE（第3世代）', how: 'Touch ID', area: '東京都' },
  { at: '2025/4/18 8:03', dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都' },
  { at: '2025/4/15 20:11', dev: 'iPhone 15 Pro', how: 'Face ID', area: '東京都' },
  /* パスキーに対応する前(ver.2.3 まで)は、ログインID・パスワードでログインしていた(表示だけ。このアプリに入力欄は作らない) */
  { at: '2025/4/14 21:20', dev: 'iPhone 15 Pro', how: 'pw', area: '東京都' },
  { at: '2025/4/9 8:05', dev: 'iPhone 15 Pro', how: 'pw', area: '東京都' },
  { at: '2025/4/4 19:42', dev: 'iPhone 15 Pro', how: 'pw', area: '東京都' },
];
const HFILTER = [['all', 'すべて'], ['ok', '成功'], ['ng', '失敗']];
const hHit = (f, h) => f === 'all' || (f === 'ng') === !!h.ng;
let hFilter = 'all';
function historyRows() {
  const list = HISTORY.filter(h => hHit(hFilter, h));
  if (!list.length) return '<li class="ac-empty">該当するログインはありません</li>';
  return list.map(h => `<li class="ac-log${h.ng ? ' ng' : ''}">
      <span class="ac-log-ic">${svg(/iPad/.test(h.dev) ? 'tablet' : 'phone')}</span>
      <span class="ac-log-tx">
        <b class="num">${esc(h.at)}</b>
        <small>${esc(h.dev)}</small>
        <small>${h.ng ? `<span class="ac-ng">${esc(h.ng)}</span>` : `<span class="nw">${h.how === 'pw' ? 'ログインID・パスワード' : `パスキー（${esc(h.how)}）`}</span>・<span class="nw">${esc(h.area)}</span>`}</small>
      </span>
      <span class="ac-log-st${h.ng ? ' ng' : ''}">${h.ng ? '失敗' : h.now ? 'ログイン中' : '成功'}</span>
    </li>`).join('');
}
function historyPage() {
  return subPage('history', `
    <div class="ac-chips" role="radiogroup" aria-label="表示するログイン">${HFILTER.map(([k, t]) =>
      `<button type="button" role="radio" class="ac-chip${k === hFilter ? ' on' : ''}" aria-checked="${k === hFilter}" data-f="${k}">${t}<span class="n num">${HISTORY.filter(h => hHit(k, h)).length}</span></button>`).join('')}</div>
    <ul class="card ac-group ac-logs" aria-live="polite">${historyRows()}</ul>
    <p class="ac-note">直近30日間（<span class="num">2025/4/2〜5/1</span>）のログインを表示しています。地域は通信の情報から推定したもので、実際の場所と異なることがあります。</p>
    <div class="card ac-warn">
      <p><b>身に覚えのないログインがあるときは</b></p>
      <p>すぐに「パスキー（生体認証）の管理」から心当たりのない端末を削除し、コンタクトセンターへご連絡ください。</p>
      <div class="ac-warn-btns">
        <a class="btn btn-white" href="#/account/passkey">パスキーの管理</a>
        <button type="button" class="btn btn-white" data-act="call">${svg('call')}電話する</button>
      </div>
    </div>`);
}
function mountHistory(sec) {
  sec.querySelector('.ac-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    hFilter = b.dataset.f;
    sec.querySelectorAll('.ac-chip').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
    sec.querySelector('.ac-logs').innerHTML = historyRows();
  });
  /* ←→キーで絞り込みを選び直す(表示設定の文字の大きさと同じ、ラジオボタンの操作) */
  sec.querySelector('.ac-chips').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault();
    const bs = [...sec.querySelectorAll('.ac-chip')], i = bs.findIndex(x => x.classList.contains('on'));
    const b = bs[(i + d + bs.length) % bs.length]; b.click(); b.focus();
  });
  sec.querySelector('[data-act="call"]').addEventListener('click', () => callSheet(sec));
}

/* 電話のシート(コンタクトセンター) */
const TEL = '0120-010101';
function callSheet(sec) {
  openSheet(sec, {
    title: '大和証券 コンタクトセンター',
    body: `<p class="ac-tel num">${TEL}</p><p class="ac-sheet-note ac-c">受付時間　平日 8:00〜18:00<br>（祝日・年末年始を除く）通話料は無料です</p>`,
    ok: '電話をかける',
    onOk: () => toast('このモックからは電話をかけません'),
  });
}

/* ---- 通知設定(端末に覚える) ---- */
const NOTIFY = [
  ['お取引', [
    ['exec', '約定のお知らせ', 'ご注文が約定したとき'],
    ['cash', '入出金のお知らせ', 'ご入金・ご出金の手続きが完了したとき'],
  ]],
  ['マーケット', [
    ['alert', '株価アラート', 'ウォッチリストの銘柄が、前日比±5%以上動いたとき'],
    ['market', 'マーケットの概況', '平日の寄り付き後（9:05）と大引け後（15:35）'],
    ['talk', '株talkの回答', 'AIからの回答が届いたとき'],
  ]],
  ['お知らせ', [
    ['imp', '重要なお知らせ', 'サービスの停止や規約の改定など'],
    ['promo', 'キャンペーン・おトクな情報', 'クーポンやキャンペーンのご案内'],
  ]],
  ['通知しない時間帯', [
    ['quiet', '夜間は通知しない', '22:00〜翌7:00（約定と重要なお知らせは除く）'],
  ]],
];
function notifyPage() {
  const n = prefs.notify, dis = !n.push;
  const sw = ([k, label, sub]) => {
    const locked = k === 'imp';
    return `<li><button type="button" class="ac-row" role="switch" aria-checked="${n[k]}" data-pref="${k}"${locked || dis ? ' aria-disabled="true"' : ''}>${head('', label, sub)}${locked ? `<span class="ac-lock">${svg('lock')}常にオン</span>` : tgl(n[k])}</button></li>`;
  };
  return subPage('notify', `
    <ul class="card ac-group ac-gap1">
      <li><button type="button" class="ac-row" role="switch" aria-checked="${n.push}" data-pref="push">${head('bell', 'プッシュ通知を受け取る', 'オフにすると、下の通知はすべて届かなくなります')}${tgl(n.push)}</button></li>
    </ul>
    <div class="ac-nsub${dis ? ' dis' : ''}">
      ${NOTIFY.map(([h, rows]) => `<h2 class="ac-sh">${h}</h2><ul class="card ac-group">${rows.map(sw).join('')}</ul>`).join('')}
    </div>
    <p class="ac-note">通知が届かないときは、iPhoneの「設定」→「通知」→「D-Port」で、通知が許可されているかご確認ください。</p>`);
}
function mountNotify(sec) {
  sec.querySelector('.ac-sbody').addEventListener('click', e => {
    const t = e.target.closest('[data-pref]'); if (!t) return;
    const k = t.dataset.pref, n = prefs.notify;
    if (k === 'imp') { toast('重要なお知らせは、オフにできません'); return; }
    if (k !== 'push' && !n.push) { toast('プッシュ通知をオンにすると設定できます'); return; }
    n[k] = !n[k]; savePrefs();
    t.setAttribute('aria-checked', n[k]);
    t.querySelector('.ac-tg').classList.toggle('on', n[k]);
    /* 大もとを切り替えたら、下の通知をまとめて押せる/押せないにする */
    if (k === 'push') {
      sec.querySelector('.ac-nsub').classList.toggle('dis', !n.push);
      sec.querySelectorAll('.ac-nsub [data-pref]').forEach(x => {
        if (x.dataset.pref === 'imp' || n.push) { if (x.dataset.pref !== 'imp') x.removeAttribute('aria-disabled'); }
        else x.setAttribute('aria-disabled', 'true');
      });
      toast(`プッシュ通知を${n.push ? 'オン' : 'オフ'}にしました`);
    }
  });
}

/* ---- 表示設定 ---- */
function displayPage() {
  const h = loadHide();
  return subPage('display', `
    <h2 class="ac-sh">文字の大きさ</h2>
    <div class="card ac-size">
      <div class="ac-seg" role="radiogroup" aria-label="文字の大きさ">${SIZES.map(k =>
        `<button type="button" role="radio" class="ac-seg-b${k === prefs.text ? ' on' : ''}" aria-checked="${k === prefs.text}" data-size="${k}"><span class="a ${k}">あ</span>${SIZE_NAME[k]}</button>`).join('')}</div>
      <div class="ac-prev" aria-hidden="true">
        <p class="ac-prev-k">資産総額</p>
        <p class="ac-prev-v num">862,116.22<small>円</small></p>
        <p class="ac-prev-s">評価損益 <span class="up num">+15.0円 (+3.42%)</span></p>
      </div>
      <p class="ac-note ac-in">アプリの画面全体（下のメニューを除く）の文字と部品が大きくなります。画面の幅が狭い端末では、大きくできる範囲が小さくなります。</p>
    </div>
    <h2 class="ac-sh">金額の表示</h2>
    <ul class="card ac-group">
      <li><button type="button" class="ac-row" role="switch" aria-checked="${h.total}" data-hide="total">${head('eye-off', '資産総額を隠す', 'ホームで「******」と表示します')}${tgl(h.total)}</button></li>
      <li><button type="button" class="ac-row" role="switch" aria-checked="${h.goal}" data-hide="goal">${head('eye-off', '目標金額を隠す', 'ホームで「******」と表示します')}${tgl(h.goal)}</button></li>
    </ul>
    <p class="ac-note">ホームの目のアイコンを押しても、同じように切り替えられます。</p>`);
}
function mountDisplay(sec) {
  sec.querySelector('.ac-sbody').addEventListener('click', e => {
    const s = e.target.closest('[data-size]');
    if (s) {
      prefs.text = s.dataset.size; savePrefs(); applyText();
      sec.querySelectorAll('.ac-seg-b').forEach(x => { const on = x === s; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
      return;
    }
    const t = e.target.closest('[data-hide]');
    if (t) {
      const k = t.dataset.hide, h = loadHide(); h[k] = !h[k]; saveHide(h);
      t.setAttribute('aria-checked', h[k]);
      t.querySelector('.ac-tg').classList.toggle('on', h[k]);
    }
  });
  /* ↑↓←→キーで文字の大きさを選び直す(ラジオボタンと同じ操作) */
  sec.querySelector('.ac-seg').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault();
    const bs = [...sec.querySelectorAll('.ac-seg-b')], i = bs.findIndex(x => x.classList.contains('on'));
    const b = bs[(i + d + bs.length) % bs.length]; b.click(); b.focus();
  });
}

/* ---- よくあるご質問 ---- */
const FAQ = [
  ['ログイン・パスキー', [
    ['パスキーとは何ですか？', 'パスワードの代わりに、スマートフォンの顔認証や指紋認証を使ってログインするしくみです。認証の情報は端末の外に送られないため、パスワードを盗まれたり、偽のサイトに入力してしまったりする心配がありません。'],
    ['機種変更をしたら、どうすればよいですか？', '新しい端末にD-Portをインストールし、はじめの画面の「新規登録」から、規約の確認・オンライントレードの口座との連携・パスキーの登録を行ってください。登録が終わったら、古い端末のパスキーを「設定一覧」→「パスキー（生体認証）の管理」から削除してください。'],
    ['顔認証や指紋認証がうまくいきません。', '端末の「設定」で、Face ID・Touch ID・指紋認証が有効になっているかご確認ください。マスクや手袋、画面の汚れが原因のこともあります。何度か失敗すると、端末のパスコードの入力を求められます。'],
  ]],
  ['連携サービス', [
    ['連携できるサービスを教えてください。', '大和証券、大和ネクスト銀行、DAIWA LIFEPLAN、大和コネクト証券、ダイワのiDeCoと連携できます。アカウント画面の「連携サービスを追加」から連携してください。'],
    ['連携を解除すると、どうなりますか？', 'そのサービスの資産がD-Portに表示されなくなり、D-Portからかんたんにログインできなくなります。各サービスの口座やお預かりしている資産には影響ありません。あとからもう一度連携することもできます。'],
    ['よく使うリンクを上に並べたい。', 'アカウント画面の大和証券のカードにある「編集」を押し、各行の右のつまみを押したまま上下に動かすと、並び順を変えられます。'],
  ]],
  ['表示・通知', [
    ['金額を隠すことはできますか？', 'ホームの資産総額・目標金額の右にある目のアイコンを押すと、金額を「******」で表示します。「設定一覧」→「表示設定」からも切り替えられます。'],
    ['文字を大きくしたい。', '「設定一覧」→「表示設定」の「文字の大きさ」で、標準・大きめ・特大から選べます。'],
    ['通知が届きません。', 'iPhoneの「設定」→「通知」→「D-Port」で通知が許可されているかと、「設定一覧」→「通知設定」で受け取りたい通知がオンになっているかをご確認ください。'],
  ]],
  ['資産・マーケット', [
    ['資産の金額はいつ更新されますか？', '資産情報の評価金額は、前営業日の終値をもとに毎朝更新されます。国内株式の「リアルタイム評価金額」は、現在の株価で計算しています。'],
    ['株価は遅れて表示されますか？', 'マーケット情報の株価・指数・為替は、配信元の都合により20分以上遅れて表示される場合があります。最新の株価でのお取引は、オンライントレードでご確認ください。'],
    ['D-Portで株式の売買はできますか？', 'D-Portでは、ご注文や出金のお手続きはできません。銘柄詳細の「買う」「売る」を押すと、オンライントレードの注文画面へ移ります。'],
  ]],
];
function faqPage() {
  return subPage('faq', `
    <label class="ac-search">${icon('search')}<input type="search" placeholder="キーワードでさがす（例：パスキー）" aria-label="よくあるご質問をキーワードでさがす" enterkeyhint="search"></label>
    <div class="ac-faq">${FAQ.map(([h, qs], gi) => `<section class="ac-fsec"><h2 class="ac-sh">${esc(h)}</h2><ul class="card ac-group">${qs.map(([q, a], i) => `
      <li class="ac-qa"><button type="button" class="ac-q" aria-expanded="false" aria-controls="ac-a${gi}-${i}"><span class="qm">Q</span><span class="qt">${esc(q)}</span>${icon('chevd', 'chev')}</button>
        <div class="ac-a" id="ac-a${gi}-${i}" hidden><span class="qm">A</span><p>${esc(a)}</p></div></li>`).join('')}</ul></section>`).join('')}</div>
    <p class="ac-empty ac-faq-none" hidden>該当するご質問が見つかりませんでした。<br>ことばを変えてさがすか、コンタクトセンターへお問い合わせください。</p>
    <button type="button" class="btn btn-white ac-wide" data-ext="大和証券 よくあるご質問">ほかのご質問を見る${svg('ext')}</button>
    <h2 class="ac-sh">お問い合わせ</h2>
    <div class="card ac-contact">
      <p class="ac-contact-h">大和証券 コンタクトセンター</p>
      <p class="ac-tel num">${TEL}</p>
      <p class="ac-contact-s">受付時間　平日 8:00〜18:00<span class="nw">（祝日・年末年始を除く）</span></p>
      <button type="button" class="btn btn-red" data-act="call">${svg('call')}電話する</button>
    </div>`);
}
function mountFaq(sec) {
  const body = sec.querySelector('.ac-sbody');
  body.addEventListener('click', e => {
    const q = e.target.closest('.ac-q');
    if (q) {
      const open = q.getAttribute('aria-expanded') !== 'true';
      q.setAttribute('aria-expanded', open);
      q.nextElementSibling.hidden = !open;
      return;
    }
    if (e.target.closest('[data-act="call"]')) callSheet(sec);
  });
  /* キーワードで絞り込む(質問と答えの文に含むものだけを出し、当たったものは開いておく) */
  const input = sec.querySelector('.ac-search input');
  input.addEventListener('input', () => {
    const w = input.value.trim().toLowerCase();
    let hits = 0;
    sec.querySelectorAll('.ac-fsec').forEach(s => {
      let n = 0;
      s.querySelectorAll('.ac-qa').forEach(li => {
        const hit = !w || li.textContent.toLowerCase().includes(w);
        li.hidden = !hit; if (hit) n++;
        const q = li.querySelector('.ac-q');
        if (w && hit) { q.setAttribute('aria-expanded', 'true'); q.nextElementSibling.hidden = false; }
        else if (!w) { q.setAttribute('aria-expanded', 'false'); q.nextElementSibling.hidden = true; }
      });
      s.hidden = !n; hits += n;
    });
    sec.querySelector('.ac-faq-none').hidden = !!hits;
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
}

/* ---- アプリについて ---- */
function aboutPage() {
  return subPage('about', `
    <div class="card ac-app">
      <span class="ac-appic" aria-hidden="true"><b>D</b>-Port</span>
      <p class="ac-app-n">D-Port</p>
      <p class="ac-app-v num">バージョン ${VERSION}</p>
      <p class="ac-latest">${svg('okc')}最新のバージョンです</p>
    </div>
    <h2 class="ac-sh">バージョン情報</h2>
    <ul class="card ac-group">
      ${kvRow('バージョン', `<span class="num">${VERSION}（${BUILD}）</span>`)}
      ${kvRow('公開日', `<span class="num">${RELEASED}</span>`)}
      ${kvRow('対応OS', 'iOS 16.0以上')}
    </ul>
    <h2 class="ac-sh">提供</h2>
    <ul class="card ac-group">
      ${kvRow('提供元', '大和証券株式会社')}
      ${kvRow('登録番号', '金融商品取引業者<br>関東財務局長（金商）第108号')}
      ${kvRow('加入協会', ['日本証券業協会', '一般社団法人日本投資顧問業協会', '一般社団法人金融先物取引業協会', '一般社団法人第二種金融商品取引業協会'].map(t => `<span>${t}</span>`).join(''), 'stack')}
    </ul>
    <h2 class="ac-sh">このアプリについて</h2>
    <ul class="card ac-group">
      ${goRow('#/account/terms', 'doc', '利用規約')}
      ${goRow('#/account/privacy', 'shield', 'プライバシーポリシー')}
      ${goRow('#/account/send', 'send', '利用者情報の外部送信について')}
      ${goRow('#/account/licenses', 'info', 'オープンソースライセンス')}
      ${extRow('大和証券ホームページ', 'globe', '大和証券ホームページ')}
      ${extRow('App Store（D-Port）', 'star', 'App Storeでレビューを書く')}
    </ul>`);
}

/* ---- オープンソースライセンス ---- */
const MIT = 'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';
const APACHE = 'Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at\n\nhttp://www.apache.org/licenses/LICENSE-2.0\n\nUnless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.';
const OSS = [
  ['Alamofire', '5.9.1', 'MIT', 'Copyright (c) 2014-2022 Alamofire Software Foundation (http://alamofire.org/)'],
  ['DGCharts', '5.1.0', 'Apache-2.0', 'Copyright 2016 Daniel Cohen Gindi & Philipp Jahoda'],
  ['Firebase Apple SDK', '10.24.0', 'Apache-2.0', 'Copyright 2017 Google LLC'],
  ['KeychainAccess', '4.2.2', 'MIT', 'Copyright (c) 2014 kishikawa katsumi'],
  ['Kingfisher', '7.11.0', 'MIT', 'Copyright (c) 2019 Wei Wang'],
  ['lottie-ios', '4.4.3', 'Apache-2.0', 'Copyright 2018 Airbnb, Inc.'],
  ['SnapKit', '5.7.1', 'MIT', 'Copyright (c) 2011-Present SnapKit Team - https://github.com/SnapKit'],
  ['SwiftProtobuf', '1.26.0', 'Apache-2.0', 'Copyright 2014-2024 Apple Inc. and the Swift project authors'],
];
function licensesPage() {
  return subPage('licenses', `
    <p class="ac-lead">D-Portは、次のオープンソースソフトウェアを利用しています。名前を押すと、著作権の表示とライセンスの全文を確認できます。</p>
    <ul class="card ac-group ac-oss">${OSS.map(([n, v, lic, c], i) => `
      <li class="ac-qa"><button type="button" class="ac-q" aria-expanded="false" aria-controls="ac-l${i}"><span class="qt"><b>${esc(n)}</b><small class="num">${esc(v)}・${esc(lic)}</small></span>${icon('chevd', 'chev')}</button>
        <div class="ac-lic" id="ac-l${i}" hidden><p>${esc(c)}</p><pre>${esc(lic === 'MIT' ? MIT : APACHE)}</pre></div></li>`).join('')}</ul>`);
}
function mountAccordion(sec) {
  sec.querySelector('.ac-sbody').addEventListener('click', e => {
    const q = e.target.closest('.ac-q'); if (!q) return;
    const open = q.getAttribute('aria-expanded') !== 'true';
    q.setAttribute('aria-expanded', open);
    q.nextElementSibling.hidden = !open;
  });
}

/* ---- 利用規約・プライバシーポリシー・外部送信(アプリの中で読む) ----
   新規登録の手順1で同意してもらう文書と同じもの(data.js の DOCS) */
/* 箇条書きは番号付き。「項目：内容」だけの並び(外部送信の公表事項)は、項目と内容の表にする */
const docList = p => p.every(x => x.includes('：'))
  ? `<dl class="ac-doc-dl">${p.map(x => { const [k, ...v] = x.split('：'); return `<div><dt>${esc(k)}</dt><dd>${esc(v.join('：'))}</dd></div>`; }).join('')}</dl>`
  : `<ol class="ac-doc-ol">${p.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
function docPage(page) {
  const d = DOCS.find(x => x.id === page);
  return subPage(page, `
    <article class="card ac-doc">
      <h2>${esc(d.title)}</h2>
      <p class="ac-doc-d">${esc(d.date)}</p>
      <div class="ac-doc-in">${d.body.map(([h, ...parts]) => `<section>${h ? `<h3>${esc(h)}</h3>` : ''}${parts.map(x => Array.isArray(x) ? docList(x) : `<p>${esc(x)}</p>`).join('')}</section>`).join('')
        .replaceAll('D-Port', '<span class="nw">D-Port</span>')/* 「D-Port」はハイフンの所で折り返さない */}</div>
      <p class="ac-doc-end">大和証券株式会社</p>
    </article>
    <button type="button" class="btn btn-white ac-wide" data-ext="${esc(d.ext)}">ホームページで見る${svg('ext')}</button>`);
}

/* ---- 画面の割り当て ---- */
const PAGES = {
  settings: [settingsPage, mountSettings],
  add: [addPage, mountAdd],
  profile: [profilePage],
  passkey: [passkeyPage, mountPasskey],
  history: [historyPage, mountHistory],
  notify: [notifyPage, mountNotify],
  display: [displayPage, mountDisplay],
  faq: [faqPage, mountFaq],
  about: [aboutPage],
  licenses: [licensesPage, mountAccordion],
  terms: [() => docPage('terms')],
  privacy: [() => docPage('privacy')],
  send: [() => docPage('send')],
};

export function render(sub) {
  /* アプリの中のリンクでサブページを開いたときは、この履歴に来た元を書いておく(「‹」で戻るため)。
     リンクを押した画面から移ってきたときだけ使う(押しても移らなかったときの覚えは、次の画面に持ち越さない) */
  if (opener && opener.hash === prevHash && sub.length) {
    history.replaceState({ ...(history.state || {}), acFrom: prevHash, acLabel: opener.label, acTab: opener.tab }, '');
  }
  opener = null;
  syncSignup();
  if (sub.length > 1) return null;
  if (!sub.length) {
    editing = null;
    return { key: 'account/', html: mainPage(), mount: mountMain };
  }
  const p = PAGES[sub[0]];
  if (!p) return null;
  return {
    key: 'account/' + sub[0],
    html: p[0](),
    mount: root => {
      const sec = root.querySelector('.ac-sub');
      mountBack(sec, sub[0]);
      p[1] && p[1](sec);
    },
  };
}
