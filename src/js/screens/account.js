/* account.js — アカウント(下のタブ「アカウント」)
   #/account           名前と「設定一覧」ボタン、連携サービスのカード(大和証券・大和ネクスト銀行・DAIWA LIFEPLAN)
   #/account/settings  設定一覧
   カードの「編集」で並び替え、「解除」で連携の解除(どちらもこのモジュールの変数で覚える) */
import { tabbar, icon, esc, toast } from '../ui.js';
import { USER, LINKS } from '../data.js';
import { reset as resetNotice } from './notice.js';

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
};
const svg = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${SVG[name]}</svg>`;

/* 参考画像で DAIWA LIFEPLAN のカードの下(下のタブに隠れる所)に見える、もう1つの枠(見本として補う) */
const EXTRA = { 'DAIWA LIFEPLAN': ['ライフプランシミュレーション'] };

/* ---- 画面の中で覚えておくこと(ログアウトで消す) ---- */
let off = {};        // 連携を解除したサービス名 → true
let order = {};      // サービス名 → リンクの並び順(並び替えの結果)
let editing = null;  // 並び替え中のサービス名
let editFrom = '';   // 並び替えを始めたときの並び(「完了」で変わったかを見る)
const PREFS0 = { push: true, hide: false };
let prefs = { ...PREFS0 };  // 設定一覧のトグルの状態

/* 設定一覧の「‹」：アカウント画面の「設定一覧」から開いたときは、履歴を積まずにブラウザの戻ると同じ動きにする
   (積むと、そのあと端末の戻るで設定一覧に戻ってしまうため)。直前の URL は hashchange で覚える */
let openedHere = false, prevHash = '';
addEventListener('hashchange', e => { prevHash = new URL(e.oldURL).hash; });

const items = s => order[s.name] || s.items;

/* ⓘを押したときの一言(DAIWA LIFEPLAN は口座ではないので「サービス」。解除した後は連携していない旨) */
const KIND = { 'DAIWA LIFEPLAN': 'サービス' };
const infoMsg = s => off[s.name] ? `${s.name}とは連携していません` : `${s.name}の${KIND[s.name] || '口座情報'}と連携しています`;

/* リンクの枠(角丸の細い枠の中に行が並ぶ)。並び替え中は、右のつまみを押したまま上下か、つまみで ↑↓キー */
function linkBox(s, list, sortable) {
  const isOff = off[s.name];
  return `<ul class="ac-links${sortable ? ' editing' : ''}${isOff ? ' off' : ''}" data-svc="${esc(s.name)}">${list.map(t => sortable
    ? `<li data-item="${esc(t)}"><span class="tx">${esc(t)}</span><button type="button" class="ac-grip" aria-label="${esc(t)}を並び替える（上下の矢印キーで移動）">${svg('grip')}</button></li>`
    : `<li><a href="#" data-toast="${isOff ? '連携するとご利用いただけます' : '外部サイト（' + esc(t) + '）に移動します'}"><span class="tx">${esc(t)}</span>${svg('ext')}</a></li>`).join('')}</ul>`;
}

/* 右上の小さなボタン(編集 / 完了 / 解除 / 連携する) */
function actionBtn(s) {
  if (off[s.name]) return `<button class="btn-sm ac-act" data-act="link">${icon('link')}<span>連携する</span></button>`;
  if (s.action === 'edit') return editing === s.name
    ? `<button class="btn-sm ac-act done" data-act="done">${svg('check')}<span>完了</span></button>`
    : `<button class="btn-sm ac-act" data-act="edit">${svg('sort')}<span>編集</span></button>`;
  if (s.action === 'unlink') return `<button class="btn-sm ac-act" data-act="unlink">${svg('unlink')}<span>解除</span></button>`;
  return '';
}

/* 連携サービス1件のカード */
function svcCard(s) {
  const isOff = off[s.name], btn = actionBtn(s);
  return `<li class="card ac-card" data-svc="${esc(s.name)}">
    <h2 class="ac-name${/^[\x20-\x7e]+$/.test(s.name) ? ' latin' : ''}">${esc(s.name)}<button class="ac-i" data-toast="${esc(infoMsg(s))}" aria-label="${esc(s.name)}について">${icon('info')}</button></h2>
    <div class="ac-state${btn ? ' has-btn' : ''}"><span class="st${isOff ? ' off' : ''}"><i></i>${isOff ? '未連携' : esc(s.state)}</span>${btn}</div>
    ${linkBox(s, items(s), editing === s.name)}
    ${(EXTRA[s.name] || []).map(t => linkBox(s, [t], false)).join('')}
  </li>`;
}

const cards = () => LINKS.map(svcCard).join('');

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
      <button class="btn btn-white ac-add" data-toast="連携できるサービスを準備中です">${icon('plus')}<span>連携サービスを追加</span></button>
    </div>
    ${tabbar('account')}
  </section>`;
}

/* ---- 下から出す確認のシート(解除・ログアウトで使う) ----
   開いたらシートにフォーカスを移し、Esc・地の部分・キャンセルで閉じる。Tab はシートの中だけを回る */
function openSheet(sec, { title, text, ok, onOk }) {
  closeSheet(sec);
  const opener = document.activeElement;
  sec.insertAdjacentHTML('beforeend', `<div class="sheet-dim ac-dim"></div>
    <div class="sheet ac-sheet" role="dialog" aria-modal="true" aria-labelledby="ac-sheet-h" aria-describedby="ac-sheet-p" tabindex="-1">
      <div class="sheet-grip"></div>
      <h2 id="ac-sheet-h">${esc(title)}</h2>
      <p id="ac-sheet-p">${text}</p>
      <div class="ac-sheet-btns">
        <button class="btn btn-red" data-sheet="ok">${esc(ok)}</button>
        <button class="btn btn-white" data-sheet="cancel">キャンセル</button>
      </div>
    </div>`);
  const sheet = sec.querySelector('.ac-sheet');
  const close = () => {
    document.removeEventListener('keydown', key);
    closeSheet(sec);
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  };
  const key = ev => {
    if (!sheet.isConnected) { document.removeEventListener('keydown', key); return; }  // 画面が替わって消えていたら何もしない
    if (ev.key === 'Escape') { ev.preventDefault(); close(); }
    else if (ev.key === 'Tab') {
      const bs = [...sheet.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
      ev.preventDefault();
      bs[i < 0 ? (ev.shiftKey ? bs.length - 1 : 0) : (i + (ev.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
    }
  };
  document.addEventListener('keydown', key);
  sec.querySelector('.ac-dim').addEventListener('click', close);
  sheet.addEventListener('click', e => {
    const b = e.target.closest('[data-sheet]'); if (!b) return;
    close();
    if (b.dataset.sheet === 'ok') onOk();
  });
  sheet.focus({ preventScroll: true });
}
function closeSheet(sec) {
  sec.querySelectorAll('.ac-dim, .ac-sheet').forEach(el => el.remove());
}

/* ---- 並び替え(つまみを押したまま上下に動かす) ----
   つかんだ行は DOM から外さず、となりの行のほうを前後に入れ替える(外すと指やマウスの追いかけが切れるため)。
   動きと離したことは window で受け取り、離した・取り消された・追いかけが切れた のどれでも1回だけ終わらせる */
function startDrag(e, grip) {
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
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  grip.addEventListener('lostpointercapture', up);
}

function mountMain(root) {
  const sec = root.querySelector('.ac');
  const list = sec.querySelector('.ac-list');
  /* 描き直すと押したボタンが消えるので、そのカードの右上のボタン(完了・連携する など)にフォーカスを移す */
  const redraw = name => {
    list.innerHTML = cards();
    list.querySelector(`.ac-card[data-svc="${CSS.escape(name)}"] .ac-act`)?.focus({ preventScroll: true });
  };
  const svc = name => LINKS.find(s => s.name === name);
  list.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const name = b.closest('.ac-card').dataset.svc;
    const act = b.dataset.act;
    if (act === 'edit') { editing = name; editFrom = items(svc(name)).join('\n'); redraw(name); }
    else if (act === 'done') {
      editing = null; redraw(name);
      if (items(svc(name)).join('\n') !== editFrom) toast('並び順を保存しました');  // 並びが変わった時だけ
    }
    else if (act === 'link') { delete off[name]; redraw(name); toast(`${name}と連携しました`); }
    else if (act === 'unlink') openSheet(sec, {
      title: `${name}との連携を解除しますか？`,
      text: '解除すると、このアプリから' + esc(name) + 'のサービスを開けなくなります。あとからもう一度連携することができます。',
      ok: '解除する',
      onOk: () => { off[name] = true; if (editing === name) editing = null; redraw(name); toast('連携を解除しました'); },
    });
  });
  list.addEventListener('pointerdown', e => {
    const g = e.target.closest('.ac-grip'); if (g) startDrag(e, g);
  });
  /* キーボードでの並び替え：つまみで ↑↓キーを押すと、となりの行と入れ替える(つまみのフォーカスはそのまま) */
  list.addEventListener('keydown', e => {
    const g = e.target.closest('.ac-grip'); if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const li = g.closest('li'), ul = li.parentElement;
    const up = e.key === 'ArrowUp', to = up ? li.previousElementSibling : li.nextElementSibling;
    if (!to) return;
    if (up) li.after(to); else li.before(to);
    order[ul.dataset.svc] = [...ul.children].map(x => x.dataset.item);
  });
  sec.querySelector('.ac-set').addEventListener('click', () => { openedHere = true; });
}

/* ---- 設定一覧 ---- */
const SETTINGS = [
  ['アプリの設定', [
    { key: 'push', ic: 'bell', label: '通知設定', sub: 'プッシュ通知を受け取る', toggle: true },
    { ic: 'key', label: 'パスキー（生体認証）の管理', toast: 'パスキーの管理画面は準備中です' },
    { key: 'hide', ic: 'eye-off', label: '表示設定（金額を隠す）', sub: 'ホームと資産情報の金額を「****」で表示', toggle: true },
  ]],
  ['連携', [
    { ic: 'link', label: '連携サービスの管理', href: '#/account' },
  ]],
  ['サポート', [
    { ic: 'help', label: 'よくあるご質問', ext: true, toast: '外部サイト（よくあるご質問）に移動します' },
    { ic: 'doc', label: '利用規約', ext: true, toast: '外部サイト（利用規約）に移動します' },
    { ic: 'info', label: 'バージョン情報', value: '2.4.0' },
  ]],
];
/* 設定一覧の行頭アイコン(ui.js に無いもの) */
const SET_IC = {
  key: '<circle cx="7.6" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.2 12h9M18 12v3.6M21 12v2.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  help: '<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9.5 9.6a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.1-2.5 3.7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="17" r="1.1" fill="currentColor"/>',
  doc: '<path d="M6.5 3.8h7.4l4 4v12.4h-11.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.6 4v4h4M9.2 12.4h5.6M9.2 15.8h5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
};
const setIcon = n => SET_IC[n] ? `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${SET_IC[n]}</svg>` : icon(n);

function setRow(r) {
  const head = `${setIcon(r.ic)}<span class="lb">${esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>`;
  if (r.toggle) return `<li><button class="ac-row" role="switch" aria-checked="${prefs[r.key]}" data-pref="${r.key}">${head}<span class="ac-tg${prefs[r.key] ? ' on' : ''}"><i></i></span></button></li>`;
  if (r.value) return `<li><div class="ac-row">${head}<span class="val num">${esc(r.value)}</span></div></li>`;
  if (r.href) return `<li><a class="ac-row" href="${r.href}">${head}${icon('chevr', 'chev')}</a></li>`;
  return `<li><a class="ac-row" href="#" data-toast="${esc(r.toast)}">${head}${icon(r.ext ? 'ext' : 'chevr', r.ext ? 'ext' : 'chev')}</a></li>`;
}

function settingsPage() {
  return `<section class="scr ac ac-settings">
    <div class="scr-head ac-bar">
      <a class="ac-back" href="#/account" aria-label="アカウントに戻る">${icon('chevl')}</a>
      <h1 class="scr-title">設定一覧</h1>
    </div>
    <div class="scr-body ac-sbody">
      ${SETTINGS.map(([h, rows]) => `<h2 class="ac-sh">${h}</h2><ul class="card ac-group">${rows.map(setRow).join('')}</ul>`).join('')}
      <ul class="card ac-group"><li><button class="ac-row ac-logout" data-act="logout">ログアウト</button></li></ul>
      <p class="ac-copy">非公式のUI再現モック(大和証券とは関係ありません)</p>
    </div>
    ${tabbar('account')}
  </section>`;
}

/* ログアウトしたら、この画面とお知らせで覚えていたこと(解除・並び順・トグル・既読など)を消す */
function resetAll() {
  off = {}; order = {}; editing = null; prefs = { ...PREFS0 };
  resetNotice();
}

function mountSettings(root, canBack) {
  const sec = root.querySelector('.ac-settings');
  if (canBack) sec.querySelector('.ac-back').addEventListener('click', e => { e.preventDefault(); history.back(); });
  sec.querySelector('.ac-sbody').addEventListener('click', e => {
    const t = e.target.closest('[data-pref]');
    if (t) {
      const k = t.dataset.pref; prefs[k] = !prefs[k];
      t.setAttribute('aria-checked', prefs[k]);
      t.querySelector('.ac-tg').classList.toggle('on', prefs[k]);
      /* 見本なので、切り替えた結果は一言で伝える(金額を隠す は、ほかの画面の表示は変えない) */
      toast(k === 'hide' ? '見本のため、金額の表示は変わりません' : `プッシュ通知を${prefs[k] ? 'オン' : 'オフ'}にしました`);
      return;
    }
    if (e.target.closest('[data-act="logout"]')) openSheet(sec, {
      title: 'ログアウトしますか？',
      text: '次回のご利用時は、パスキー認証でもう一度ログインしてください。',
      ok: 'ログアウト',
      onOk: () => { resetAll(); location.hash = '#/welcome'; },
    });
  });
}

export function render(sub) {
  /* 「設定一覧」ボタンから、たった今開いたか(そのときだけ「‹」をブラウザの戻ると同じにする) */
  const canBack = openedHere && prevHash === '#/account';
  openedHere = false;
  if (sub[0] === 'settings' && sub.length === 1) return { key: 'account/settings', html: settingsPage(), mount: root => mountSettings(root, canBack) };
  if (sub.length) return null;
  editing = null;
  return { key: 'account/', html: mainPage(), mount: mountMain };
}
