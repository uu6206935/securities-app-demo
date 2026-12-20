/* main.js — 画面の切り替え(URL の # の後ろで決める)。それぞれの中身は screens/<画面>.js の頭に詳しく書いてある
   #/welcome                  はじめの画面(新規登録 か ログイン を選ぶ)
   #/login                    ログイン(パスキー認証)
   #/signup                   新規登録(はじめてご利用の方へ)
     #/signup/terms           手順1 規約等の確認と同意      #/signup/link     手順2 オンライントレードとの口座の連携
     #/signup/passkey         手順3 パスキーの登録          #/signup/done     登録完了
   #/home                     ホーム
     #/home/goal              目標金額を変更するシート      #/home/coupon     利用者特典クーポンのシート
   #/assets                   資産一覧
     #/assets/<id>            その資産の詳しい中身のシート
   #/market/<tab>             マーケット  tab = watchlist | index | search | ranking | fx | news | contents(#/market だけなら index へ)
     #/market/index/<id>      指数の詳しい中身のシート      #/market/fx/<id>  通貨の詳しい中身のシート
     #/market/search/<語>     その語で検索した結果          #/market/ranking/<番号>  その種類のランキング(0=値上がり率)
     #/market/news/<id>       ニュースの本文                #/market/contents/<id>   動画の再生シート
     #/market/contents/kabutalk  株talk(AI に質問できるチャット)
   #/stock/<code>             銘柄詳細(code は 8601・7203・AAPL など。ウォッチリスト・ランキング・検索・資産から開く)
     #/stock/<code>/news/<id> 前に使っていた形。ニュースの本文(#/market/news/<id>)へ置き換えて移る
   #/account                  アカウント
     #/account/add            連携サービスを追加            #/account/settings  設定一覧
     #/account/profile        お客様情報                    #/account/passkey   パスキー(生体認証)の管理
     #/account/history        ログイン履歴                  #/account/notify    通知設定
     #/account/display        表示設定                      #/account/faq       よくあるご質問
     #/account/about          アプリについて                #/account/licenses  オープンソースライセンス
     #/account/terms          利用規約                      #/account/privacy   プライバシーポリシー
     #/account/send           利用者情報の外部送信について
   #/notice                   お知らせ
     #/notice/<id>            その本文
   # の後ろが空なら、はじめの画面へ。知らない URL は「ページが見つかりません」を出す(下のタブで他の画面へ移れる)。
   画面のモジュールを読み込めなかったときは、その画面の所にお詫びと「再読み込み」を出す

   どの画面にも効く共通の動きも、ここでまとめて受け持つ:
   - data-ext="行き先" の付いた所を押す → 外部サイトへ移る前の確認シート(ui.js の openExt)
   - data-toast="一言" の付いた所を押す → その一言をトーストで出す(ⓘの説明など、小さなお知らせだけに使う)
   - 選ばれている下のタブをもう一度押す・ステータスバーの所を押す → その画面のいちばん上へ(一段下の画面にいるときは、タブの一番上の画面へ)
   - シートのつまみを下へ引く → そのシートを閉じる
   - 履歴の深さ(戻れるか)と縦の位置を history.state に書き、ブラウザの戻るで元の位置を出す
   - ログアウトしたあとは、ログインし直すまでログインしてから見る画面を出さない(下の guard。状態は store.js) */
import { toast, placeToast, openExt, closeSheets, goBack, toTop, calm, tabbar, icon, esc } from './ui.js';
import { setLastMarket, authState, setAuth } from './store.js';

const START = '#/welcome';
/* 画面のモジュール。1つが壊れても他の画面は出るように、別々に読み込む(読めなかった画面だけ、お詫びを出す) */
const FILES = ['welcome', 'home', 'assets', 'market', 'stock', 'account', 'notice'];
const mods = {};
const SCREENS = {
  welcome: sub => mods.welcome?.render(['welcome', ...sub]),
  login: sub => mods.welcome?.render(['login', ...sub]),
  signup: sub => mods.welcome?.render(['signup', ...sub]),
  home: sub => mods.home?.render(sub),
  assets: sub => mods.assets?.render(sub),
  market: sub => mods.market?.render(sub),
  account: sub => mods.account?.render(sub),
  notice: sub => mods.notice?.render(sub),
  stock: sub => mods.stock?.render(sub),
};
const FILE_OF = { login: 'welcome', signup: 'welcome' };
/* ---- 画面を出せなかったときのページ ----
   下のタブのある画面なら、同じ下のタブも出す(そこから他の画面へ移れるように) */
const TAB_OF = { home: 'home', assets: 'assets', market: 'market', stock: 'market', account: 'account', notice: 'notice' };
const errorPage = ({ ic, title, text, note = '', btns, tab }) => ({
  key: 'error',
  html: `<section class="scr err">
    <div class="scr-body err-body">
      <span class="err-ic">${icon(ic)}</span>
      <h1>${title}</h1>
      <p>${text}</p>
      ${note ? `<p class="err-code">${esc(note)}</p>` : ''}
      <div class="err-btns">${btns}</div>
    </div>
    ${tab === undefined ? '' : tabbar(tab)}
  </section>`,
});
/* モジュールを読み込めなかった(通信が切れた・書き間違いがある など)。ホームやはじめの画面そのものが壊れていたら「ホームへ」は出さない */
const broken = (file, name, why = 'を読み込めませんでした') => errorPage({
  ic: 'warn', title: 'この画面を<wbr>表示できませんでした',
  text: '通信状況のよい所で、<wbr>もう一度<wbr>お試しください。',
  note: `詳細：screens/${file}.js ${why}`,
  btns: '<button type="button" class="btn btn-red" data-reload>再読み込み</button>'
    + (file === 'home' || file === 'welcome' ? '' : '<a class="btn btn-white" href="#/home">ホームへ</a>'),
  tab: TAB_OF[name],
});
/* 知らない URL(画面の名前が違う・銘柄やお知らせの番号がない など)。
   戻れる履歴があれば「前の画面に戻る」を主なボタン(赤)にし、その下に一番上の画面へのボタンを置く。
   ログインする前の画面(はじめの画面・ログイン・新規登録)の下では、下のタブを出さず、行き先も「はじめの画面」にする */
const PRE_LOGIN = new Set(['welcome', 'login', 'signup']);
const notFound = name => {
  const pre = PRE_LOGIN.has(name), back = depth > 0;
  const top = pre ? ['#/welcome', 'はじめの画面へ'] : ['#/home', 'ホームへ'];
  return errorPage({
    ic: 'search', title: 'ページが見つかりません',
    text: 'お探しのページは、<wbr>移動または<wbr>削除された<wbr>可能性があります。',
    btns: (back ? '<button type="button" class="btn btn-red" data-back>前の画面に戻る</button>' : '')
      + `<a class="btn ${back ? 'btn-white' : 'btn-red'}" href="${top[0]}">${top[1]}</a>`,
    tab: pre ? undefined : TAB_OF[name] ?? '',
  });
};

/* 画面確認用(tools/shot.py)：URL に ?shot が付いていたら、スマホの枠の切り欠きとホームバーも描く。
   &scroll=数 があれば、最初の画面だけその分だけ縦にずらす */
const Q = new URLSearchParams(location.search);
if (Q.has('shot')) document.documentElement.classList.add('shot');
let shotScroll = Number(Q.get('scroll')) || 0;

const app = document.getElementById('app');
/* 画面のモジュールを読み終えるまでは、読み込み中の印を出す(すぐ読めたときは見えないよう、少し待ってから出す) */
app.innerHTML = '<div id="view"><div class="boot" role="status" aria-label="読み込み中"><span></span></div></div>'
  + '<div class="dev-notch" aria-hidden="true"></div><div class="dev-bar" aria-hidden="true"></div>'
  /* ステータスバーの所の見えない押し場所と、トーストの入れ物(読み上げで確実に伝わるよう、最初から置いておく) */
  + '<div class="status-tap" aria-hidden="true"></div><div class="toast" role="status" aria-atomic="true"></div>';
const view = document.getElementById('view');

/* ---- 履歴の深さと縦の位置 ----
   history.state.d … このアプリで最初に開いた所を 0 とした深さ(ui.js の goBack が、戻れるかを見る)
   history.state.y … その画面の縦の位置(ブラウザの戻る・進む・再読み込みで、元の位置を出す)
   新しく履歴が積まれたときだけ深さを 1 増やす(location.replace で置き換えたときは増やさない。
   見分けがつかないときは増やさない方に倒す。増やしすぎると、戻るでアプリの外へ出てしまうため) */
let depth = -1, lastLen = history.length;
const REPLACE = history.replaceState.bind(history);
/* 画面が history.state を置き換えても(null で消しても)、深さと縦の位置は消さない */
history.replaceState = (s, t, u) => {
  const keep = { d: history.state?.d, y: history.state?.y };
  return REPLACE(s == null ? keep : typeof s === 'object' ? { ...keep, ...s } : s, t, u);
};
/* 履歴の中の位置(Navigation API のある Chrome・Edge・Safari 26 など)。積まれたか置き換えられたかを確実に見分けられる。
   history.length だけでは、戻ったあとに別の画面へ移ったとき(先の履歴が消えて数が変わらない)に深さを数え損ねる */
const navIndex = () => { const i = globalThis.navigation?.currentEntry?.index; return typeof i === 'number' && i >= 0 ? i : null; };
let lastIdx = navIndex();
function stamp() {
  const st = history.state, idx = navIndex();
  if (typeof st?.d === 'number') depth = st.d;
  else {
    depth = depth < 0 ? 0
      : idx !== null && lastIdx !== null ? Math.max(0, depth + idx - lastIdx)
      : history.length > lastLen ? depth + 1 : depth;
    REPLACE({ ...(st && typeof st === 'object' ? st : {}), d: depth }, '');
  }
  lastLen = history.length;
  lastIdx = idx;
}
/* いまの縦の位置を、いまの履歴に書いておく(動かし終わったときと、何かを押したとき=別の画面へ移る直前) */
let saveTimer = 0;
const saveY = () => {
  clearTimeout(saveTimer);
  const b = view.querySelector('.scr-body');
  if (b && history.state?.y !== Math.round(b.scrollTop)) REPLACE({ ...history.state, y: Math.round(b.scrollTop) }, '');
};
view.addEventListener('scroll', e => {
  if (!e.target.classList?.contains('scr-body')) return;
  clearTimeout(saveTimer);
  const b = e.target;
  saveTimer = setTimeout(() => { if (b.isConnected) saveY(); }, 200);
}, true);
app.addEventListener('click', saveY, true);

/* URL の一部を元の文字に戻す(% の書き方が壊れていたら、そのまま使う) */
const decode = s => { try { return decodeURIComponent(s); } catch { return s; } };

/* ---- ログインの状態で、出してよい画面かを見る(store.js の authState) ----
   ・ログイン・新規登録の完了の画面から、履歴を置き換えてほかの画面へ移った → ログインを終えた
     (welcome.js は location.replace でホームへ移る。URL を書き換えて移ったときは履歴が積まれるので、ログインしたことにしない)
   ・ログアウトしたあと → ログインしてから見る画面は出さず、はじめの画面に置き換える(ブラウザの戻る・URL を直接開いたときも)
   ・ログインしたあと、ブラウザの戻る・進むでログインより前の画面へ来た → ホームに置き換える(本物のアプリと同じく、戻ってもログイン前の画面は出ない)
   置き換えたときは true を返す */
function guard(name, e, fresh, replaced) {
  const pre = PRE_LOGIN.has(name);
  const from = (e?.oldURL ? new URL(e.oldURL).hash : '').replace(/\/+$/, '');
  if (!pre && replaced && (from === '#/login' || from === '#/signup/done')) { setAuth(from === '#/login' ? 'in' : 'signup'); return false; }
  const st = authState();
  if (!pre && st === 'out') { location.replace(START); return true; }
  if (pre && st === 'in' && !fresh) { location.replace('#/home'); return true; }
  return false;
}

let lastKey = null, routeSeq = 0;
function route(e) {
  const path = location.hash.replace(/^#\/?/, '');
  if (!path) { location.replace(START); return; }
  const [name, ...sub] = path.split('/').filter(Boolean).map(decode);
  /* #/market だけのときは、マーケットが出す「指標・指数」の URL にそろえる(下のタブのリンク先と同じにして、もう一度押したら上へ戻るように) */
  if (name === 'market' && !sub.length) { location.replace('#/market/index'); return; }
  clearTimeout(saveTimer);
  /* 開いていたシートは閉じる(下がって消える動きは、この後で同じ画面のまま描き直すときだけ見せる) */
  const leaving = [...view.querySelectorAll('.scr > .sheet:not(.out)')];
  closeSheets('route', true);
  /* 新しく積まれたか置き換えられた履歴か(戻る・進む・再読み込みで来た履歴には、前に書いた深さがある)。置き換えなら深さは変わらない */
  const fresh = typeof history.state?.d !== 'number', d0 = depth;
  stamp();
  if (guard(name, e, fresh, fresh && depth === d0)) return;
  const fn = Object.hasOwn(SCREENS, name) ? SCREENS[name] : null;
  const file = FILE_OF[name] || name;
  /* マーケットのタブは、画面を作る前に覚え直す(下のタブの「マーケット」のリンク先を、いま開くタブにするため。
     後で覚えると、1つ前のタブを指したままになり、選ばれているタブを押しても上へ戻らず前のタブへ移ってしまう)。
     覚えるのは上のタブの一覧そのもの(検索語・ランキングの番号付きも含む)を開いたときだけ。ホームなどからニュースの本文や
     指数のシートを開いただけで、お客様が選んでいないタブに変わらないよう、本文・株talk・シートの URL では覚え直さない */
  const tabRoot = sub.length === 1 || sub[0] === 'search' || sub[0] === 'ranking';
  const prevMarket = name === 'market' && sub[0] && mods.market && tabRoot ? setLastMarket(sub[0]) : null;
  /* 画面を作る途中で失敗したときも、真っ白にせずお詫びのページを出す */
  let r = null, why = '';
  try { r = fn && mods[file] ? fn(sub) : null; }
  catch (err) { console.error(`screens/${file}.js の画面を作れませんでした`, err); why = 'で画面を作れませんでした'; }
  if (!r || r.key === 'error') {
    /* 出せなかったタブは覚えない(お詫びのページの下のタブも、前に見ていたタブを指すように、ページを作る前に戻す) */
    if (prevMarket) setLastMarket(prevMarket);
    if (!r) r = fn && (why || !mods[file]) ? broken(file, name, why || undefined) : notFound(name);
  }
  const key = r.key || name + '/' + (sub[0] || '');
  const seq = ++routeSeq;
  /* ブラウザの戻るなどで、URL で開いていたシートだけが消える(後ろの画面は同じ)ときは、
     シートが下がりきってから描き直す(シートの「閉じる」ボタンで閉じたときと同じ見え方にする) */
  if (leaving.length && key === lastKey && !/class="sheet[\s"]/.test(r.html) && !calm()) {
    leaving.forEach(s => {
      s.classList.add('out');
      if (s.previousElementSibling?.classList.contains('sheet-dim')) s.previousElementSibling.classList.add('out');
    });
    setTimeout(() => { if (seq === routeSeq) paint(r, key, file); }, 200);
    return;
  }
  paint(r, key, file);
}
/* 画面を描き直す */
function paint(r, key, file) {
  /* 同じ画面の中で下のシートを開け閉めしただけなら、縦の位置を保つ。ブラウザの戻るで来たときは、前にいた位置を出す */
  const body = view.querySelector('.scr-body');
  const keep = key === lastKey && body ? body.scrollTop : (history.state?.y || 0);
  view.innerHTML = r.html;
  const nb = view.querySelector('.scr-body');
  if (nb && keep) nb.scrollTop = keep;
  /* 上に固定の部分がない画面は、ステータスバーの所に地の色の帯を重ねる(base.css .scr-status) */
  const scr = view.querySelector('.scr');
  if (scr && nb && scr.firstElementChild === nb) {
    const bg = getComputedStyle(nb).backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') scr.insertAdjacentHTML('afterbegin', `<div class="scr-status" style="background:${bg}"></div>`);
  }
  try { r.mount?.(view); } catch (err) { console.error(`screens/${file}.js の画面の動きを付けられませんでした`, err); }
  /* 中身を mount で足す画面は、足したあとで縦の位置をもう一度合わせる(画面が自分で位置を決めたときは触らない) */
  if (nb && keep && nb.isConnected && nb.scrollTop === 0) nb.scrollTop = keep;
  if (shotScroll && nb) { nb.scrollTop = shotScroll; shotScroll = 0; }
  const moved = key !== lastKey;
  lastKey = key;
  tappable();
  if (moved) announce(); else refocus(lastHash);
  lastHash = location.hash;
  /* URL で開くシート(#/home/coupon など)が出た・消えたときも、出ているトーストをシートに重ならない高さへ移す */
  placeToast();
}
/* 同じ画面のまま、URL で開いていたシートだけを閉じたとき(#/assets/8601 → #/assets など)、描き直しでフォーカスが
   行き場を失っていたら、そのシートを開いたリンク(閉じる前の URL を指すリンク)へ戻す(キーボードで続きから操作できるように) */
let lastHash = '';
function refocus(prev) {
  const a = document.activeElement;
  if (!prev || (a && a !== document.body && a.isConnected)) return;
  const opener = [...view.querySelectorAll('a[href]')].find(l => l.getAttribute('href') === prev && !l.closest('[inert]'));
  opener?.focus({ preventScroll: true });
}

/* 別の画面に移ったら、ブラウザのタブの題をその画面の名前にし(履歴の一覧でも見分けられるように)、
   押したリンクが消えてフォーカスが行き場を失っていたら、新しい画面の見出しへ移す(読み上げがそこから始まるように) */
const BASE_TITLE = document.title;
let booted = false;
function announce() {
  const scr = view.querySelector('.scr');
  const h1 = scr?.querySelector('h1');
  /* 下のタブの一番上の画面はタブの名前(マーケットは上のタブの名前も)、それより下の画面と下のタブのない画面は見出し */
  const txt = el => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const tab = scr?.querySelector('.tabbar a.on');
  const top = txt(scr?.querySelector('.toptabs .on'));
  const label = txt(tab?.querySelector('span:not(.badge):not(.sr)'));
  /* 長い見出し(はじめの画面の「…を選択してください」のような文)は、画面の名前ではないので使わない */
  const head = txt(h1).length <= 20 ? txt(h1) : '';
  const name = tab && atTabRoot(tab) ? (top ? `${top} - ${label}` : label) : head || label;
  document.title = name ? `${name} - ${BASE_TITLE}` : BASE_TITLE;
  const lost = !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected;
  if (booted && lost && h1) {
    if (!h1.hasAttribute('tabindex')) h1.tabIndex = -1;
    h1.focus({ preventScroll: true });
  }
  booted = true;
}

/* ---- 押したときの共通の動き ---- */
/* 選ばれている下のタブが、いまの画面の一番上の階層を指しているか。
   マーケットは、検索語やランキングの番号が付いていても、上のタブが出ていれば同じ画面(ニュースの本文や株talk のように
   上のタブのない画面は一段下の画面なので、下のタブを押すとそのタブの一番上へ戻る。iPhone のアプリと同じ) */
const atTabRoot = a => {
  const h = a.getAttribute('href');
  return location.hash === h
    || (a.dataset.tab === 'market' && location.hash.startsWith(h + '/') && !!view.querySelector('.scr .toptabs'));
};
app.addEventListener('click', e => {
  /* 外部サイトへ移るボタン・リンク → 確認シート */
  const ext = e.target.closest('[data-ext]');
  if (ext) { e.preventDefault(); openExt(ext.dataset.ext); return; }
  /* 小さなお知らせ(ⓘの説明など) → トースト */
  const t = e.target.closest('[data-toast]');
  if (t) { e.preventDefault(); toast(t.dataset.toast); return; }
  /* 選ばれている下のタブをもう一度押した・ステータスバーの所を押した → いちばん上へ(下の階層にいるときは、ふつうにその一番上の画面へ移る) */
  const tab = e.target.closest('.tabbar a.on');
  if (tab && atTabRoot(tab)) { e.preventDefault(); toTop(); return; }
  if (e.target.closest('.status-tap')) { toTop(); return; }
  /* お詫び・見つからないページのボタン */
  if (e.target.closest('.err [data-reload]')) { location.reload(); return; }
  if (e.target.closest('.err [data-back]')) { goBack(PRE_LOGIN.has(location.hash.split('/')[1]) ? '#/welcome' : '#/home'); return; }
  /* 念のための受け止め:
     ・http(s) で始まるリンク → アプリの外へは出ず、外部サイトの確認シートを出す(行き先はリンクの文字か、サイトの名前)
     ・行き先のない href="#" → 何もしない(# だけの URL になって、はじめの画面へ戻されないように) */
  const a = e.target.closest('a[href]');
  if (a && /^https?:/i.test(a.getAttribute('href'))) {
    e.preventDefault();
    openExt(a.textContent.replace(/\s+/g, ' ').trim() || new URL(a.href).hostname);
  } else if (a && a.getAttribute('href') === '#') e.preventDefault();
});

/* data-toast・data-ext を li や div に付けたときも、キーボードで選んで Enter / スペースで押せるようにする */
const NATIVE = 'a[href],button,input,select,textarea,summary,label,[tabindex]';
let tapQueued = false;
function tappable() {
  tapQueued = false;
  view.querySelectorAll('[data-toast],[data-ext]').forEach(el => {
    if (el.matches(NATIVE)) return;
    el.tabIndex = 0;
    if (!el.hasAttribute('role') && !el.matches('li,tr,td,th')) el.setAttribute('role', 'button');
  });
}
/* 画面が後から中身を書き換えたとき(絞り込み・並び替えなど)も、まとめて1回だけやり直す */
new MutationObserver(() => { if (!tapQueued) { tapQueued = true; queueMicrotask(tappable); } })
  .observe(view, { childList: true, subtree: true });

app.addEventListener('keydown', e => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  /* 上のタブ: ←→ でとなりのタブへ、Home / End で端のタブへ(フォーカスだけ移し、Enter で開く) */
  if (t.matches('.toptabs [role="tab"]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
    const tabs = [...t.parentElement.querySelectorAll('[role="tab"]')];
    const i = tabs.indexOf(t), n = tabs.length;
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
    e.preventDefault();
    tabs[j].focus();
    tabs[j].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && t.matches('[data-toast],[data-ext],[role="button"]') && !t.matches('a[href],button,input,select,textarea,summary')) {
    e.preventDefault();
    t.click();
  }
});

/* iPhone の Safari は、触れたことを受け取る仕組み(touchstart)がないと、押している間の見た目(:active)を出さない */
document.addEventListener('touchstart', () => {}, { passive: true });

/* ---- シートのつまみを下へ引いて閉じる(どの画面のシートでも) ----
   引いている間はシートが指についてくる。80px 以上(素早く払ったときは 24px 以上)下げて離したら、
   シートを下まで下げてから、後ろの暗い地を押したことにして閉じる(閉じ方は各画面の決まりのまま)。足りなければ元の位置へ戻す */
app.addEventListener('pointerdown', e => {
  const grip = e.target.closest('.sheet-grip');
  const sh = grip?.closest('.sheet');
  if (!sh || e.button !== 0 || sh.classList.contains('out') || sh.getAttribute('aria-busy') === 'true') return;  // 処理中のシートは引いても閉じない
  const id = e.pointerId, y0 = e.clientY, t0 = performance.now();
  let dy = 0, moved = false;
  try { grip.setPointerCapture(id); } catch { /* 取れなくても動かせる */ }
  const move = ev => {
    if (ev.pointerId !== id) return;
    dy = Math.max(0, ev.clientY - y0);
    if (!moved && dy < 4) return;
    moved = true;
    sh.style.transition = 'none';
    sh.style.transform = `translateY(${dy}px)`;
  };
  const up = ev => {
    if (ev.pointerId !== id) return;
    grip.removeEventListener('pointermove', move);
    grip.removeEventListener('pointerup', up);
    grip.removeEventListener('pointercancel', up);
    if (!moved) return;
    /* 引いて離したあとに来る click で、つまみを押したこと(閉じる)にならないように、その1回だけ止める */
    const stop = c => { c.stopPropagation(); c.preventDefault(); };
    addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', stop, { capture: true }), 60);
    const fast = dy / Math.max(1, performance.now() - t0) > 0.5;
    const dim = sh.previousElementSibling?.classList.contains('sheet-dim') ? sh.previousElementSibling : null;
    if (dim && ev.type === 'pointerup' && (dy > 80 || (fast && dy > 24))) {
      sh.style.transition = 'transform .2s ease-in';
      sh.style.transform = 'translateY(100%)';
      dim.style.transition = 'opacity .2s ease-in';
      dim.style.opacity = '0';
      setTimeout(() => {
        if (dim.isConnected) dim.click();
        /* 地を押しても閉じないシートだったときは、元の位置へ戻す */
        setTimeout(() => {
          if (!sh.isConnected || sh.classList.contains('out')) return;
          sh.style.transition = 'transform .2s ease'; sh.style.transform = '';
          dim.style.opacity = '';
        }, 400);
      }, 200);
    } else {
      sh.style.transition = 'transform .2s ease';
      sh.style.transform = '';
      setTimeout(() => { sh.style.transition = ''; }, 220);
    }
  };
  grip.addEventListener('pointermove', move);
  grip.addEventListener('pointerup', up);
  grip.addEventListener('pointercancel', up);
});

/* 画面のモジュールを読み終えてから、切り替えを始める(各モジュールが自分の hashchange を先に登録できるように) */
Promise.allSettled(FILES.map(f => import(`./screens/${f}.js`).then(m => { mods[f] = m; })))
  .then(rs => {
    rs.forEach((r, i) => { if (r.status === 'rejected') console.error(`screens/${FILES[i]}.js を読み込めませんでした`, r.reason); });
    window.addEventListener('hashchange', route);
    route();
  });
