/* main.js — 画面の切り替え(URL の # の後ろで決める)
   #/welcome            はじめの画面(新規登録 か ログイン を選ぶ)
   #/login              ログイン(パスキー認証)
   #/signup             新規登録(見本)
   #/home               ホーム
   #/assets             資産一覧      #/assets/<id> でその資産の詳しい中身を下から出す
   #/market/<tab>       マーケット    tab = watchlist | index | search | ranking | fx | news | contents
   #/account            アカウント    #/account/settings で設定一覧
   #/notice             お知らせ      #/notice/<id> でその本文
   知らない URL は、はじめの画面に戻す */
import { toast } from './ui.js';
import { setLastMarket } from './store.js';

const START = '#/welcome';
/* 画面のモジュール。1つが壊れても他の画面は出るように、別々に読み込む(読めなかった画面だけ、お詫びを出す) */
const FILES = ['welcome', 'home', 'assets', 'market', 'account', 'notice'];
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
};
const FILE_OF = { login: 'welcome', signup: 'welcome' };
const broken = name => `<section class="scr"><div class="scr-body pad-top" style="padding:80px 24px;text-align:center">
  <p style="font-weight:700">この画面を読み込めませんでした</p>
  <p style="margin-top:8px;font-size:13px;color:var(--sub)">src/js/screens/${name}.js</p>
  <a class="btn btn-white" style="margin-top:24px" href="#/home">ホームへ</a></div></section>`;

/* 画面確認用(tools/shot.py)：URL に ?shot が付いていたら、スマホの枠の切り欠きとホームバーも描く。
   &scroll=数 があれば、最初の画面だけその分だけ縦にずらす */
const Q = new URLSearchParams(location.search);
if (Q.has('shot')) document.documentElement.classList.add('shot');
let shotScroll = Number(Q.get('scroll')) || 0;

const app = document.getElementById('app');
app.innerHTML = '<div id="view"></div><div class="dev-notch" aria-hidden="true"></div><div class="dev-bar" aria-hidden="true"></div>';
const view = document.getElementById('view');

let lastKey = null;
function route() {
  const [name, ...sub] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const fn = SCREENS[name];
  const file = FILE_OF[name] || name;
  if (fn && !mods[file]) { view.innerHTML = broken(file); lastKey = null; return; }
  const r = fn && fn(sub);
  if (!r) { location.replace(START); return; }
  if (name === 'market' && sub[0]) setLastMarket(sub[0]);
  /* 同じ画面の中で下のシートを開け閉めしただけなら、縦の位置を保つ */
  const key = r.key || name + '/' + (sub[0] || '');
  const body = view.querySelector('.scr-body');
  const keep = key === lastKey && body ? body.scrollTop : 0;
  view.innerHTML = r.html;
  const nb = view.querySelector('.scr-body');
  if (nb && keep) nb.scrollTop = keep;
  /* 上に固定の部分がない画面は、ステータスバーの所に地の色の帯を重ねる(base.css .scr-status) */
  const scr = view.querySelector('.scr');
  if (scr && nb && scr.firstElementChild === nb) {
    const bg = getComputedStyle(nb).backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') scr.insertAdjacentHTML('afterbegin', `<div class="scr-status" style="background:${bg}"></div>`);
  }
  r.mount && r.mount(view);
  if (shotScroll && nb) { nb.scrollTop = shotScroll; shotScroll = 0; }
  lastKey = key;
}

/* 作り込んでいない操作(外部サイトへ移るボタンなど)は、押したら一言だけ出す */
app.addEventListener('click', e => {
  const t = e.target.closest('[data-toast]');
  if (t) { e.preventDefault(); toast(t.dataset.toast); }
});

/* 画面のモジュールを読み終えてから、切り替えを始める(各モジュールが自分の hashchange を先に登録できるように) */
Promise.allSettled(FILES.map(f => import(`./screens/${f}.js`).then(m => { mods[f] = m; })))
  .then(rs => {
    rs.forEach((r, i) => { if (r.status === 'rejected') console.error(`screens/${FILES[i]}.js を読み込めませんでした`, r.reason); });
    window.addEventListener('hashchange', route);
    route();
  });
