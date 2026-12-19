/* welcome.js — はじめの画面(#/welcome)、ログイン(#/login)、新規登録(#/signup)
   下のタブは出さない。ログインはパスキー認証のボタンだけ(ID やパスワードの入力欄は作らない) */
import { icon } from '../ui.js';

/* 指紋のアイコン(パスキー認証)。46×46 */
const FINGER = `<svg class="wl-ic wl-finger" viewBox="0 0 46 46" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
  <path d="M9 5C10.1 4.6 13.2 3 15.5 2.4C17.8 1.8 20.3 1.6 22.8 1.6C25.2 1.6 27.6 1.8 30 2.4C32.4 3 35.8 4.6 36.9 5"/>
  <path d="M2.7 17.5C4.4 16.2 9.6 11.3 12.9 9.6C16.2 7.8 19.4 7 22.8 7C26.1 7 29.8 7.9 33.2 9.6C36.6 11.3 41.4 16 43 17.3"/>
  <path d="M6.7 38.6C6.4 36.9 5 31 5 28.1C5 25.2 5.8 23.4 7 21.3C8.2 19.2 9.6 17.2 12.2 15.8C14.9 14.4 19.4 13 22.8 12.9C26.1 12.8 29.7 14.1 32.3 15.5C34.9 16.9 37 19.2 38.5 21.3C40 23.4 41.4 26 41.6 28.1C41.9 30.2 40.8 32.4 40 33.7C39.2 35 38 35.4 37 35.8C36 36.2 34.9 36.4 33.9 36.2C32.9 36 31.6 35.3 30.8 34.6C30 33.9 29.3 32.9 28.9 31.8C28.5 30.7 28.6 29.1 28.3 28.1C28 27.1 27.6 26.3 27.1 25.7C26.6 25.1 26 24.6 25.3 24.3C24.6 24 23.6 23.7 22.8 23.7C21.9 23.7 21.1 23.7 20.3 24.1C19.5 24.5 18.4 25.2 17.8 26C17.2 26.8 16.7 27.8 16.6 29.1C16.5 30.4 16.7 32.3 17.2 33.7C17.7 35.1 18.4 36.4 19.4 37.7C20.3 39 21.7 40.3 23.1 41.4C24.5 42.5 26.4 43.5 27.7 44.2C29 44.9 30.3 45.5 30.8 45.8"/>
  <path d="M18.1 45.4C17.2 44.2 14.1 40.7 12.9 38.3C11.7 35.9 10.9 33.7 10.7 31.2C10.5 28.7 10.8 25.4 11.6 23.5C12.4 21.6 13.4 20.4 15.3 19.5C17.2 18.6 20.7 18.1 22.8 18C24.8 17.9 26.1 18.1 27.7 18.9C29.3 19.7 31.1 21.3 32.3 22.6C33.5 23.9 34.3 25.3 34.8 26.6C35.3 27.9 35 29.9 35.1 30.6"/>
  <path d="M22.8 29.1C22.9 30 22.8 32.8 23.4 34.3C24 35.8 24.9 37 26.1 38C27.3 39 28.9 40 30.8 40.5C32.7 41 36.5 40.8 37.6 40.8"/>
</g></svg>`;
/* 顔認証のアイコン(四隅の枠と顔)。46×46 */
const FACE = `<svg class="wl-ic wl-face" viewBox="0 0 46 46" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M1.9 15V7a5 5 0 0 1 5-5H14M32 2h7.3a5 5 0 0 1 5 5V15M44.3 33v6.4a5 5 0 0 1-5 5H32M14 44.4H6.9a5 5 0 0 1-5-5V33"/>
  <path d="M14.4 16.6v4.6M31.8 16.6v4.6M23.5 16.4v8.2q0 1.6-1.6 1.6h-1.4M15.6 30.6q7.2 6.6 14.4 0"/>
</g></svg>`;

/* はじめの画面:イラストと「新規登録」「ログイン」 */
function welcome() {
  return `<section class="scr wl wl-welcome">
    <div class="scr-body">
      <img class="wl-hero" src="src/img/welcome_hero.svg" width="206" height="130" alt="">
      <h1 class="wl-lead">「新規登録」か「ログイン」を<br>選択してください</h1>
      <div class="wl-acts">
        <a class="btn btn-white" href="#/signup">新規登録</a>
        <a class="btn btn-red" href="#/login">ログイン</a>
      </div>
    </div>
  </section>`;
}

/* ログイン:パスキー認証(指紋・顔認証)のボタンだけ */
function login() {
  return `<section class="scr wl wl-login">
    <div class="scr-body">
      <h1 class="wl-title">ログイン</h1>
      <div class="wl-card">
        <div class="wl-ics">${FINGER}${FACE}</div>
        <p class="wl-pk" aria-live="polite">パスキー認証</p>
        <button type="button" class="btn btn-red wl-go">ログイン</button>
        <p class="wl-sub">新規登録の方は <a href="#/signup">こちら</a></p>
      </div>
    </div>
  </section>`;
}

/* 新規登録(見本):手順の説明と、口座の有無で分かれる2つのボタン */
/* 説明の「|」は、行を折り返してよい文節の切れ目(<wbr> にする。文節の途中では折り返さない) */
const STEPS = [
  ['口座を開設する', 'スマートフォンで|本人確認書類を|撮影して|お申し込みいただけます。'],
  ['ログイン情報を受け取る', '口座開設が|完了すると、|ログインに|必要な情報を|メールで|お届けします。'],
  ['アプリに登録する', '指紋や顔認証（パスキー）を|登録すると、|次回から|かんたんに|ログインできます。'],
];
const NOPE = '見本のため、この先はありません';
function signup() {
  return `<section class="scr wl wl-signup">
    <div class="scr-head wl-head">
      <a class="wl-back" href="#/welcome" aria-label="戻る">${icon('chevl')}</a>
      <h1>新規登録</h1>
    </div>
    <div class="scr-body">
      <p class="wl-intro">A-Portのご利用には、ABC証券の口座と<br>アプリへの登録が必要です。</p>
      <ol class="wl-steps">${STEPS.map(([t, d], i) => `<li>
        <span class="no num">${i + 1}</span>
        <div><b>${t}</b><p>${d.replaceAll('|', '<wbr>')}</p></div>
      </li>`).join('')}</ol>
      <div class="wl-acts">
        <button type="button" class="btn btn-red" data-toast="${NOPE}">ABC証券の口座をお持ちの方</button>
        <button type="button" class="btn btn-white" data-toast="${NOPE}">口座をお持ちでない方</button>
      </div>
      <p class="wl-sub wl-sub-out">登録がお済みの方は <a href="#/login">ログイン</a></p>
    </div>
  </section>`;
}

/* ログインを押したら、パスキー認証の見本の演出(約0.8秒)をしてからホームへ */
function mountLogin(root) {
  const card = root.querySelector('.wl-card');
  const go = root.querySelector('.wl-go');
  const label = root.querySelector('.wl-pk');
  go.addEventListener('click', () => {
    if (card.classList.contains('is-auth')) return;
    card.classList.add('is-auth');
    go.disabled = true;
    label.textContent = '認証しています…';
    const t1 = setTimeout(() => {
      label.textContent = '認証しました';
      card.classList.add('is-done');
    }, 650);
    /* ログイン画面を戻る先に残さない(本物のアプリと同じく、戻るでログイン画面に戻らない) */
    const t2 = setTimeout(() => { location.replace('#/home'); }, 900);
    /* 演出中に別の画面へ移ったら、あとから勝手にホームへ飛ばないよう取り消す */
    window.addEventListener('hashchange', () => { clearTimeout(t1); clearTimeout(t2); }, { once: true });
  });
}

export function render(sub) {
  const [name, ...rest] = sub;
  if (rest.length) return null;
  if (name === 'welcome') return { html: welcome() };
  if (name === 'login') return { html: login(), mount: mountLogin };
  if (name === 'signup') return { html: signup() };
  return null;
}
