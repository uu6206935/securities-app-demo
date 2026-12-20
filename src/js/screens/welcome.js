/* welcome.js — はじめの画面(#/welcome)、ログイン(#/login)、新規登録(#/signup …)
   下のタブは出さない。ログインはパスキー認証のボタンだけ(ID やパスワードなどの入力欄は作らない)

   新規登録は、口座をお持ちの方がアプリを使い始めるまでの手順:
     #/signup          はじめてご利用の方へ(全体の流れと、口座の有無で分かれる2つのボタン)
     #/signup/terms    手順1 規約等の確認と同意
     #/signup/link     手順2 オンライントレードとの口座の連携
     #/signup/passkey  手順3 パスキーの登録
     #/signup/done     登録完了
   手順どうしの行き来は location.replace にして、履歴には新規登録の1件だけを残す
   (ブラウザの戻るで手順の途中に戻らず、新規登録を抜けられる。完了後にホームから戻っても手順に戻らない) */
import { icon, esc, openSheet, goBack, toast } from '../ui.js';
import { USER } from '../data.js';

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

/* この画面だけで使う小さなアイコン(24×24。線は currentColor) */
const G = {
  key: '<circle cx="8" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12.2 12H21M17.6 12v3.4M20.4 12v2.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  check: '<path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  alert: '<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.4v5.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="16.4" r="1.15" fill="currentColor"/>',
  person: '<circle cx="12" cy="8.4" r="3.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5 19.6c.7-3.4 3.5-5.4 7-5.4s6.3 2 7 5.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  lock: '<rect x="5" y="10.4" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8.2 10.4V7.8a3.8 3.8 0 0 1 7.6 0v2.6" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  shield: '<path d="M12 3.2 19 6v5.4c0 4.4-2.9 8-7 9.4-4.1-1.4-7-5-7-9.4V6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m8.8 12 2.3 2.3 4.2-4.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  touch: '<path d="M9.4 11.6V5.8a1.6 1.6 0 0 1 3.2 0v5.4M12.6 10.6a1.6 1.6 0 0 1 3.2 0v1.2M15.8 11.2a1.6 1.6 0 0 1 3.2 0v3.6c0 3.4-2.4 6-5.8 6h-.8c-2 0-3.4-.9-4.6-2.6L5.4 14.6a1.6 1.6 0 0 1 2.6-1.9l1.4 1.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  doc: '<path d="M7 3.4h7.2L18.6 8v11.4a1.2 1.2 0 0 1-1.2 1.2H7a1.2 1.2 0 0 1-1.2-1.2V4.6A1.2 1.2 0 0 1 7 3.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M14 3.6V8h4.4M9 12.4h6.4M9 15.8h6.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  phone: '<path d="M7.4 3.8h2.4l1.4 4-1.8 1.4a11 11 0 0 0 5.4 5.4l1.4-1.8 4 1.4v2.4a2 2 0 0 1-2.2 2C10.4 18.2 5.8 13.6 5.4 6a2 2 0 0 1 2-2.2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  device: '<rect x="6.6" y="2.8" width="10.8" height="18.4" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10.6 18.2h2.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  swap: '<path d="M4 9h14.4M14.6 5.2 18.4 9l-3.8 3.8M20 15H5.6M9.4 11.2 5.6 15l3.8 3.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
};
const g = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${G[name]}</svg>`;

/* 顔認証の読み取りの絵(四隅の枠・顔・上下に動く線・認証できたときのチェック)。64×64 */
const SCAN = `<svg class="wl-scan" viewBox="0 0 64 64" aria-hidden="true">
  <g class="fr" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18V11a7 7 0 0 1 7-7h7M46 4h7a7 7 0 0 1 7 7v7M60 46v7a7 7 0 0 1-7 7h-7M18 60h-7a7 7 0 0 1-7-7v-7"/></g>
  <g class="fc" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 23v6M43 23v6M33 23v11q0 2.2-2.2 2.2h-1.6M22 43q10 9 20 0"/></g>
  <rect class="ln" x="9" y="9" width="46" height="2.4" rx="1.2"/>
  <path class="ck" d="M18 33.5 27.5 43 46.5 23" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/* お客様の名前と、連携する口座(お取引店・口座番号は、アカウントの「お客様情報」と同じく一部を伏せたもの) */
const NAME = esc(USER.name);
const ACCT_ROWS = `<div><dt>お名前</dt><dd>${NAME} 様</dd></div><div><dt>お取引店</dt><dd>${esc(USER.branch)}</dd></div><div><dt>口座番号</dt><dd class="num">${esc(USER.acct)}</dd></div>`;
const TEL = '0120-010101';

/* ---- 画面をまたいで覚えること ---- */
/* ログイン: 最後の失敗・キャンセルの文言(ログイン画面とそのシートにいる間だけ。ほかの画面へ移ったら消す) */
let loginErr = '';
/* 新規登録の進み具合(はじめの画面に戻ったら、最初からやり直す) */
const reg = { read: new Set(), agreed: false, linked: false, passkey: false };
const resetReg = () => { reg.read.clear(); reg.agreed = reg.linked = reg.passkey = false; };

/* =========================================================
   はじめの画面:イラストと「新規登録」「ログイン」
   ========================================================= */
/* はじめの画面のイラスト(参考画像 2.png 左をもとに SVG で描いたもの。viewBox 336×212 を 206×130 で表示)
   画面の中に直接書く(読み込み待ちで、イラストだけ遅れて出ることがないように)。
   矢じりは参考と同じく、下の返しにも柄と同じ厚みの側面を付けて、厚みのある形にする。
   面どうしの境目に地の色が細く透けないよう、側面・端の面は上面の下まで少し広げて描き、上面を後から重ねる */
const HERO = `<svg class="wl-hero" viewBox="0 0 336 212" width="206" height="130" aria-hidden="true">
<defs><linearGradient id="wl-hero-sd" gradientUnits="userSpaceOnUse" x1="55" y1="0" x2="260" y2="0"><stop offset="0" stop-color="#c02a05"/><stop offset=".46" stop-color="#e5390f"/><stop offset=".59" stop-color="#df380f"/></linearGradient><linearGradient id="wl-hero-fd" gradientUnits="userSpaceOnUse" x1="180" y1="57" x2="193" y2="36"><stop offset="0" stop-color="#c4c9eb"/><stop offset="1" stop-color="#d9dcec"/></linearGradient></defs>
<!-- 後ろの白い矢印(白い面・薄紫の厚みと折り返し・細い縁取り) -->
<path fill="#fbfbfd" d="M114.2 23.6L204 14.2L206 17.9L205.8 23.4C204.4 26.4 200.2 36.1 197.5 41.4C194.8 46.7 192.1 50.6 189.5 55.4C186.9 60.2 183.2 67.5 182 69.9L162 62.2L150 66.9L141.5 71.4C145.2 72.8 149 74.4 152 76.4C154.8 78.4 157.4 81 159.4 84C161.4 87 162.6 89.8 163.4 93C164.2 96.4 165 106 165.5 108.4L117.5 108.4C115.9 106.6 110.8 100.6 107.8 97.4C104.7 94.2 101.2 92.2 99.2 89.4C97.3 86.6 96.8 84 96.2 80.9C95.7 77.8 95.7 74.2 96 70.9C96.3 67.6 96.8 64.1 98 60.9C99.2 57.7 101 54.5 103 51.9C105 49.3 107.9 47.2 110 45.4C112.1 43.6 114.6 41.6 115.5 40.9Z"/>
<path fill="url(#wl-hero-fd)" d="M203.5 14.9L180.5 53.4L161.2 46.6C159.6 47.2 154.6 48.7 151.5 50.2C148.4 51.6 144.8 53.5 142.5 55.4C140.2 57.3 138.5 59.4 137.8 61.4C137 63.4 137.6 65.7 138.2 67.4C138.9 69.1 141 70.7 141.5 71.4L150 66.9L162 62.2L182 69.9C183.2 67.5 186.9 60.2 189.5 55.4C192.1 50.6 194.8 46.7 197.5 41.4C200.2 36.1 204.4 26.4 205.8 23.4L206 17.9Z"/>
<path fill="#adb2d3" d="M96 68.9C96.3 69.8 96.8 72.4 98 74.4C99.2 76.4 101.5 79.2 103.5 80.9C105.5 82.6 107.8 83.6 110 84.9C112.2 86.2 114.8 87.6 116.5 88.9C118.2 90.2 119.5 91.2 120.5 92.9C121.5 94.6 122 96.8 122.5 99.4C123 102 123.3 106.9 123.5 108.4L117.5 108.4C116.5 106.8 113.8 101.5 111.2 98.9C108.8 96.3 104.8 95 102.5 92.9C100.2 90.8 98.6 88.9 97.5 86.4C96.4 83.9 96 80.8 95.8 77.9C95.5 75 96 70.4 96 68.9Z"/>
<path fill="#abaecc" d="M114.2 24.2L132 32.2L115.2 40.4Z"/>
<path fill="none" stroke="#d9dbe6" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" d="M114.6 23.6L204 14.2M115.5 40.9C114.6 41.6 112.1 43.6 110 45.4C107.9 47.2 105 49.3 103 51.9C101 54.5 99.2 57.7 98 60.9C96.8 64.1 96.3 67.6 96.1 69.4M141.5 71.4C145.2 72.8 149 74.4 152 76.4C154.8 78.4 157.4 81 159.4 84C161.4 87 162.6 89.8 163.4 93C164 95.4 164.4 97.4 164.6 99.4"/>
<!-- 赤い矢印(側面 → 手前の端 → 返しの後ろの面 → 上面)。矢じりの下にも柄と同じ厚みの側面を見せる -->
<path fill="url(#wl-hero-sd)" d="M41.2 182.2L42.2 181.6L99.2 146.9C100.9 145.9 105.9 142.7 109.2 140.6C112.5 138.6 115.9 136.5 119.2 134.4C122.5 132.3 125.9 130.2 129.2 128.2C132.5 126.1 135.9 123.6 139.2 122.2C142.5 120.7 145.9 119.9 149.2 119.4C152.5 118.9 155.9 118.8 159.2 119.2C162.5 119.5 165.9 120.4 169.2 121.6C172.5 122.9 175.9 125.2 179.2 126.6C182.5 128.1 185.9 129.4 189.2 130.4C192.5 131.4 195.9 132 199.2 132.6C202.5 133.3 205.9 133.9 209.2 134.2C212.5 134.4 215.9 134.4 219.2 134.4C222.5 134.4 225.9 134.5 229.2 134.2C232.5 133.8 235.9 133.1 239.2 132.4C242.5 131.7 245.9 131 249.2 129.9C252.5 128.8 255.9 127.5 259.2 125.9C262.5 124.3 265.8 122.2 269.2 120.4C272.6 118.6 278.2 116.6 283.5 116L302.6 124L299.3 136L281.5 128.4C277.8 129.8 272.6 132.9 269.2 134.6C265.8 136.4 262.5 138.6 259.2 140.2C255.9 141.7 252.5 143.1 249.2 144.2C245.9 145.2 242.5 145.9 239.2 146.6C235.9 147.4 232.5 148.1 229.2 148.4C225.9 148.7 222.5 148.6 219.2 148.6C215.9 148.6 212.5 148.7 209.2 148.4C205.9 148.1 202.5 147.5 199.2 146.9C195.9 146.3 192.5 145.6 189.2 144.6C185.9 143.6 182.5 142.4 179.2 140.9C175.9 139.4 172.5 137.2 169.2 135.9C165.9 134.6 162.5 133.8 159.2 133.4C155.9 133 152.5 133.2 149.2 133.6C145.9 134.2 142.5 134.9 139.2 136.4C135.9 137.9 132.5 140.4 129.2 142.4C125.9 144.4 122.5 146.6 119.2 148.6C115.9 150.7 112.5 152.8 109.2 154.9C105.9 157 100.9 160.1 99.2 161.2L42.2 197.9L41.2 197.3Z"/>
<path fill="#bd2a06" d="M11.7 168.4L15.2 169.6L42.7 184.8L42.2 197.9L11.7 180.7Z"/>
<path fill="#dd370f" d="M231.4 86.7L234.6 87.3L248.8 97.7L241 105.4L239.4 104.5L231.4 97.8Z"/>
<path fill="#f44315" d="M11.7 166.9L86.7 122.6C88.6 121.2 94.2 116.2 98 113.6C101.7 111.1 105.7 109 109.2 107.2C112.7 105.3 115.9 103.9 119.2 102.6C122.5 101.4 125.9 100.2 129.2 99.4C132.5 98.6 135.9 98.3 139.2 97.9C142.5 97.5 145.9 97.2 149.2 97.2C152.5 97.1 155.9 97.2 159.2 97.4C162.5 97.6 165.9 97.7 169.2 98.2C172.5 98.6 175.9 99.3 179.2 100.2C182.5 101 185.9 102.2 189.2 103.4C192.5 104.6 195.9 106.3 199.2 107.6C202.5 109 206.2 110.7 209.2 111.6C212.2 112.6 214.5 113 217.2 113.2C219.9 113.3 222.8 112.9 225.4 112.4C228.1 111.9 230.7 110.8 233 109.9C235.2 109 237.8 107.4 239 105.8L239.4 104.5L246.6 97.6L231.4 86.7L319.3 71.8L319.3 84L302.6 124L283.5 117.5C279.2 119 272.6 120.8 269.2 122.4C265.8 124.2 262.5 126.3 259.2 127.9C255.9 129.5 252.5 130.8 249.2 131.9C245.9 133 242.5 133.7 239.2 134.4C235.9 135.1 232.5 135.8 229.2 136.2C225.9 136.5 222.5 136.4 219.2 136.4C215.9 136.4 212.5 136.4 209.2 136.2C205.9 135.9 202.5 135.3 199.2 134.6C195.9 134 192.5 133.4 189.2 132.4C185.9 131.4 182.5 130.1 179.2 128.6C175.9 127.2 172.5 124.9 169.2 123.6C165.9 122.4 162.5 121.5 159.2 121.2C155.9 120.8 152.5 120.9 149.2 121.4C145.9 121.9 142.5 122.7 139.2 124.2C135.9 125.6 132.5 128.1 129.2 130.2C125.9 132.2 122.5 134.3 119.2 136.4C115.9 138.5 112.5 140.6 109.2 142.6C105.9 144.7 100.9 148 98.8 149.3L42.2 185.4L11.7 168.4Z"/>
<!-- 前を指さす人 -->
<path fill="#f2b38c" d="M84.4 94.8C85 93.8 87.7 92.7 89.2 92.8C90.7 92.9 92.8 94.3 93.7 95.3C94.6 96.3 95 97.6 94.7 98.8C94.4 100 93.1 101.8 92 102.3C90.8 102.8 88.7 102.6 87.7 102C86.7 101.5 86.7 100 86.2 98.8C85.7 97.6 84 95.8 84.4 94.8Z"/>
<path fill="#da3a17" d="M72.7 45.3C73.3 43.9 74.9 46.6 75.7 48C76.5 49.6 76.8 50.6 77.4 54.3C78.1 58 78.8 66.3 79.4 70C80.1 73.8 79.8 73.7 81.4 77C83.1 80.4 87.9 87.4 89.2 90C90.5 92.7 89.7 92.2 89.4 93C89.2 93.9 88.3 94.9 87.4 95.3C86.6 95.7 85.4 95.8 84.4 95.3C83.4 94.8 82.4 93.8 81.4 92.3C80.4 90.8 79.4 88.6 78.4 86.3C77.4 84 76.3 81.7 75.4 78.8C74.6 75.9 74 72.6 73.4 68.8C72.9 65 72.3 60.2 72.2 56.3C72.1 52.4 72.1 46.7 72.7 45.3Z"/>
<path fill="#da3a17" d="M49 41.6C50.2 40.8 52.2 40.1 54 40.6C55.7 41 57.7 43.6 59.7 44.3C61.7 45 63.7 45.3 65.7 44.8C67.7 44.3 70.1 41 71.7 41.3C73.3 41.6 74.4 44.1 75.2 46.3C76 48.5 75.9 50.3 76.2 54.3C76.5 58.3 76.7 66 77.2 70.6C77.7 75 78.5 77.8 79.2 81.3C79.9 84.8 81.2 90 81.2 91.8C81.2 93.6 80.5 92 79 92.3C77.4 92.6 73.9 93.4 71.7 93.6C69.5 93.7 67.8 93.6 66 93.3C64.1 93 62.8 92.7 60.7 91.8C58.6 90.9 54.4 90.8 53.2 87.8C52 84.8 54.4 78.3 53.4 73.8C52.5 69.3 49 64.2 47.7 60.8C46.4 57.4 45.9 56.2 45.7 53.6C45.5 50.9 46.2 46.8 46.7 44.8C47.2 42.8 47.7 42.3 49 41.6Z"/>
<path fill="#b92b0e" d="M73.7 52.3C73.9 50.1 74.7 50.3 75.2 52.3C75.7 54.3 76 60 76.4 64.3C77 68.6 77.5 73.5 78.2 77.8C78.9 82.1 80.6 88.1 80.7 90.3C80.8 92.5 79.5 92.8 78.7 90.8C77.9 88.8 76.4 82.6 75.7 78.3C75 74 74.5 69.6 74.2 65.3C73.9 61 73.5 54.5 73.7 52.3Z"/>
<path fill="#c9320f" d="M47.2 57.8C47.6 57.3 49.5 59 50.7 61.3C51.9 63.6 53.5 67.1 54.2 71.3C54.9 75.5 54.9 83.7 54.7 86.3C54.5 88.9 53.5 88.9 53.2 86.8C52.9 84.7 53.5 77.6 52.7 73.8C51.9 70 49.1 67 48.2 64.3C47.3 61.6 46.8 58.3 47.2 57.8Z"/>
<path fill="#b92b0e" d="M53.2 86C54.4 86.3 58.5 88.6 60.7 89.3C62.9 90 64.3 90.3 66.2 90.6C68.1 90.8 70 90.9 72.2 90.8C74.4 90.7 77.7 89.9 79.2 89.8C80.7 89.7 81.1 89.9 81.4 90.3C81.8 90.7 81.9 91.7 81.4 92C81 92.4 80.6 92 79 92.3C77.3 92.6 73.9 93.4 71.7 93.6C69.5 93.7 67.8 93.6 66 93.3C64.1 93 62.8 92.7 60.7 91.8C58.6 90.9 54.4 88.8 53.2 87.8C52 86.8 52 85.8 53.2 86Z"/>
<path fill="#b92b0e" d="M82 91.6C82.7 90.6 87.4 89.3 88.7 89.6C90 89.8 89.7 91.8 89.4 92.8C89.2 93.8 88.3 94.9 87.4 95.3C86.6 95.7 85.4 95.9 84.4 95.3C83.5 94.7 81.2 92.5 82 91.6Z"/>
<path fill="#da3a17" d="M64.7 44.3C65 42.8 69.6 41.4 71.7 40C73.8 38.7 76 37 77.2 36C78.4 35.1 78.6 34.6 79.2 34.6C79.8 34.5 80.4 34.8 80.7 35.6C81 36.3 81.5 38.1 81.2 39.3C80.9 40.5 79.7 41.3 78.7 42.6C77.7 43.8 75.9 45.9 75 47C74 48.2 74.1 49.3 73.2 49.6C72.3 49.8 71.1 49.7 69.7 48.8C68.3 47.9 64.4 45.8 64.7 44.3Z"/>
<path fill="#b92b0e" d="M78.7 34.8C78.9 34.4 80 34.3 80.4 35C80.9 35.8 81.4 38.4 81.2 39.3C81 40.2 79.8 40.6 79.4 40.3C79.1 40 79.3 38.5 79.2 37.6C79.1 36.6 78.5 35.2 78.7 34.8Z"/>
<path fill="#f2b38c" d="M80 34.8C80.2 33.6 82 33.5 83.2 32.8C84.4 32.1 86 31.3 87.2 30.6C88.4 29.8 89.7 29.1 90.7 28.6C91.7 28 92.9 26.9 93.2 27C93.5 27.2 92.8 28.8 92.4 29.6C92.1 30.3 91.1 30.8 91 31.8C90.8 32.8 91.8 34.3 91.7 35.3C91.6 36.3 91.2 37.2 90.2 37.8C89.2 38.4 87.1 38.5 85.7 38.8C84.3 39.1 82.7 40.5 81.7 39.8C80.7 39.1 79.7 36 80 34.8Z"/>
<path fill="#f4bd9a" d="M57.8 32.3L65.2 31.3L67 40.3L66.2 43.4C63.8 44.2 61.6 44.1 59.8 43.4L57.4 40.3Z"/>
<path fill="#fbe4d5" d="M57.4 40.4C58.8 42.2 61.8 43.2 66.3 42.2L66.6 44C64.2 44.9 61.4 44.9 59.4 44.1C58.2 43.5 57.5 42.1 57.4 40.4Z"/>
<path fill="#f2b38c" d="M67.2 30.3C68 29.6 69.8 29.4 70.3 30.3C70.7 31.2 69.8 33 68.8 33.6C67.9 34.1 66.8 33.7 66.6 32.8C66.4 32 66.6 30.9 67.2 30.3Z"/>
<path fill="#2a1a0e" d="M54.8 20.4C55.8 18.6 57.8 17.2 60.4 16.6C63 16.1 66 16.4 68.2 17.7C70.2 19 71.2 21.1 71 23.4C70.8 25.6 69.8 27.6 68.4 29.6C67 31.4 65.8 33.4 64.2 34.4C62.8 35.1 60.4 35 59 34.2C57.8 33.4 57.2 31.6 56.2 30C55.1 28.4 53.8 26.4 53.5 24.4C53.3 23 54 21.6 54.8 20.4Z"/>
<path fill="#1a305a" d="M52.7 88.3C54 85 58.3 90.6 60.7 91.3C63.1 92 65.1 92.6 67 92.8C68.8 93 70.2 93 72 92.8C73.7 92.6 75.7 91.4 77.2 91.3C78.7 91.2 80.2 90.6 81.2 92.3C82.2 94 82.9 98.9 83.2 101.8C83.5 104.7 83.4 107.2 83.2 109.8C83 112.4 81.8 115 81.7 117.3C81.6 119.6 82.2 120.2 82.4 123.8C82.7 127.4 83.2 135 83.4 138.8C83.7 142.6 85.2 145.3 84.2 146.8C83.2 148.3 78.8 148.5 77.2 147.8C75.6 147.1 75.5 144.6 74.7 142.6C73.9 140.5 73.1 138 72.4 135.3C71.8 132.6 71.2 129.5 71 126.3C70.7 123.1 71.2 119.6 70.7 116.3C70.2 113 69 107.7 68.2 106.8C67.4 105.9 66.5 109 65.7 110.8C64.9 112.6 64.1 114.4 63.4 117.3C62.8 120.2 62.2 124.5 62 128.3C61.7 132.1 62.4 137.8 62 140C61.5 142.3 60.8 141.8 59.2 142C57.6 142.3 53.5 142.9 52.2 141.6C50.9 140.2 51.4 137 51.2 133.8C51 130.6 50.9 125.8 51.2 122C51.5 118.3 53 116.9 53.2 111.3C53.4 105.7 51.4 91.6 52.7 88.3Z"/>
<path fill="#12244b" d="M63.2 109.3C63.9 108.2 65.7 109 65.7 110.3C65.7 111.6 64.1 114.3 63.4 117.3C62.8 120.3 62.2 124.5 62 128.3C61.7 132.1 62.2 138 62 140C61.7 142.1 60.7 142.4 60.4 140.6C60.2 138.7 60.3 132.8 60.4 128.8C60.6 124.8 61 120 61.4 116.8C61.9 113.6 62.5 110.4 63.2 109.3Z"/>
<path fill="#12244b" d="M79.2 93.8C79.4 91.9 80.5 91 81.2 92.3C81.9 93.6 82.9 98.9 83.2 101.8C83.5 104.7 83.4 107.2 83.2 109.8C83 112.4 81.8 115 81.7 117.3C81.6 119.6 82.2 120.2 82.4 123.8C82.7 127.4 83.2 135 83.4 138.8C83.7 142.6 84.4 145.4 84.2 146.8C84 148.2 82.5 149.5 82 147.3C81.4 145.1 81.3 138.6 81 133.8C80.6 129 80.1 123.8 80 118.8C79.8 113.8 80.3 108 80.2 103.8C80.1 99.6 79 95.7 79.2 93.8Z"/>
<path fill="#264174" d="M55.4 98.3L58.4 98.3L57.4 137.3L54.6 137.3Z"/>
<path fill="#264174" d="M73.6 97.3L76.4 97.3L78.1 140.3L75.4 140.3Z"/>
<path fill="#1a2138" d="M51.2 139.3C52.8 138.4 58.4 138.6 60.7 138.8C63 139 63.9 139.8 64.7 140.3C65.5 140.8 65.9 141.3 65.7 142C65.5 142.8 64.4 143.8 63.7 144.6C63 145.3 62.6 145.8 61.7 146.6C60.8 147.3 59.4 148.3 58.2 149C57 149.8 55.3 150.8 54.2 150.8C53.1 150.8 52.2 150.4 51.7 149.3C51.2 148.2 51 146 51 144.3C50.9 142.6 49.6 140.2 51.2 139.3Z"/>
<path fill="#1a2138" d="M74 143.8C75.4 142.8 80.9 142.2 82.7 142.3C84.5 142.4 83.8 143.8 84.7 144.3C85.6 144.8 87.6 144.4 88.2 145C88.8 145.7 89.2 147.3 88.4 148.3C87.7 149.3 85.3 150.5 83.7 151.3C82.1 152.1 80 153.1 78.7 153.3C77.4 153.5 76.7 153.1 76 152.3C75.2 151.5 74.5 149.7 74.2 148.3C73.9 146.9 72.5 144.8 74 143.8Z"/>
<path fill="#e4e5ec" d="M52.4 140.6C53.2 140.2 55.8 140 56.7 140.3C57.6 140.6 58.1 141.8 57.7 142.3C57.3 142.8 55.1 143.5 54.2 143.6C53.3 143.6 52.5 143 52.2 142.6C51.9 142 51.7 140.9 52.4 140.6Z"/>
<path fill="#e4e5ec" d="M76 146C76.6 145.6 79.8 145.3 80.7 145.6C81.6 145.8 82.1 146.8 81.4 147.3C80.8 147.8 77.9 148.5 77 148.3C76 148.1 75.3 146.5 76 146Z"/>
</svg>`;

function welcome() {
  return `<section class="scr wl wl-welcome">
    <div class="scr-body">
      ${HERO}
      <h1 class="wl-lead">「新規登録」か「ログイン」を<br>選択してください</h1>
      <div class="wl-acts">
        <a class="btn btn-white" href="#/signup">新規登録</a>
        <a class="btn btn-red" href="#/login">ログイン</a>
      </div>
    </div>
  </section>`;
}

/* =========================================================
   ログイン:パスキー認証(指紋・顔認証)のボタンだけ
   待機 → 認証中(下から認証のシート) → 完了(ホームへ)。シートでキャンセルすると、失敗の文言と「ログインできない方」を出す
   ========================================================= */
function login() {
  const err = loginErr;
  return `<section class="scr wl wl-login">
    <div class="scr-body">
      <h1 class="wl-title">ログイン</h1>
      <div class="wl-card">
        <div class="wl-ics">${FINGER}${FACE}</div>
        <p class="wl-pk" aria-live="polite">パスキー認証</p>
        <p class="wl-err" role="alert">${err ? `${g('alert')}<span>${esc(err)}</span>` : ''}</p>
        <button type="button" class="btn btn-red wl-go"><span class="wl-spin" aria-hidden="true"></span><span class="wl-go-t">ログイン</span></button>
        <p class="wl-sub">新規登録の方は <a href="#/signup">こちら</a></p>
      </div>
      <button type="button" class="wl-trouble"${err ? '' : ' hidden'}>ログインできない方${icon('chevr')}</button>
    </div>
  </section>`;
}

/* ---- パスキー認証のシート(端末の認証画面に当たるもの。ログインとパスキーの登録で共通) ----
   開くとすぐ顔認証の読み取りを始め、約1.3秒で認証できた表示にしてから閉じる。
   キャンセル・✕・地の部分・つまみ・Esc で閉じると onCancel、「パスキーが見つからない場合」で onHelp、読み取りが終わると onDone を呼ぶ */
const PK_TEXT = {
  login: {
    title: 'パスキーでログイン',
    lead: '保存済みのパスキーで、D-Portにログインします。',
    sub: 'このiPhoneに保存されたパスキー',
    scan: 'Face IDで本人確認をしています',
    ok: '認証しました',
  },
  create: {
    title: 'パスキーを作成',
    lead: 'D-Portにログインするためのパスキーを、このiPhoneに保存します。',
    sub: '新しいパスキー（このiPhone）',
    scan: 'Face IDで本人確認をしています',
    ok: 'パスキーを保存しました',
  },
};
let sheetSeq = 0;   // シートの見出しの id を毎回別にする
function passkeySheet(mode, { onDone, onCancel, onHelp }) {
  const t = PK_TEXT[mode];
  const id = `wl-pks-h${++sheetSeq}`;
  let timers = [], ok = false;
  const stop = () => { timers.forEach(clearTimeout); timers = []; };
  const sheet = openSheet({
    cls: 'wl-pks', labelledby: id,
    html: `<div class="wl-pks-hd">
        <span class="wl-badge">${g('key')}</span>
        <div><h2 id="${id}">${t.title}</h2><p class="num">daiwa.jp</p></div>
        <button type="button" class="wl-x" data-sheet-close aria-label="閉じる">${icon('close')}</button>
      </div>
      <p class="wl-pks-lead">${t.lead}</p>
      <div class="wl-acct">${g('person')}<div><b>${NAME} 様</b><span>${t.sub}</span></div></div>
      <div class="wl-pks-st">${SCAN}<p aria-live="polite">${t.scan}</p></div>
      <button type="button" class="btn btn-white" data-sheet-close>キャンセル</button>
      ${onHelp ? '<button type="button" class="wl-pks-help" data-pk-help>パスキーが見つからない場合</button>' : ''}`,
    /* 閉じ方で分ける。認証できた表示のあとは、キャンセルされても認証できたことにする。画面が替わったときは何もしない */
    onClose: r => {
      stop();
      if (r === 'route') return;
      if (r === 'ok' || ok) onDone();
      else if (r === 'help') onHelp();
      else onCancel();
    },
  });
  const sh = sheet.el;
  sh.querySelector('[data-pk-help]')?.addEventListener('click', () => sheet.close('help'));
  /* 読み取り → 認証できた(チェックを描く) → 少し見せてから閉じる */
  timers.push(setTimeout(() => { ok = true; sh.classList.add('is-ok'); sh.querySelector('.wl-pks-st p').textContent = t.ok; }, 1300));
  timers.push(setTimeout(() => sheet.close('ok'), 1900));
  return sheet;
}

/* ---- 下から出す読み物のシート(ログインできない方へ・規約の本文で共通) ----
   見出しと ✕、縦に動く本文、下の「閉じる」(foot はその上に足す一言)。✕・閉じる・地の部分・つまみ・Esc で閉じる */
function readSheet({ cls, title, body, foot = '' }) {
  const id = `wl-rd-h${++sheetSeq}`;
  return openSheet({
    cls: `wl-rd ${cls}`, labelledby: id,
    html: `<div class="wl-rd-hd"><h2 id="${id}">${title}</h2><button type="button" class="wl-x" data-sheet-close aria-label="閉じる">${icon('close')}</button></div>
      <div class="wl-rd-body">${body}</div>
      <div class="wl-rd-ft">${foot}<button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>`,
  });
}

/* ---- ログインできない方へ(よくある原因と対処。押すと答えが開く) ---- */
const HELP = [
  ['機種変更をした・パスキーが見つからない',
    `<p>パスキーは、登録した端末（または同じアカウントで同期している端末）でだけ使えます。機種変更や端末の初期化のあとは、もう一度登録してください。</p>
     <a class="wl-help-go" href="#/signup">新規登録から、パスキーを登録し直す${icon('chevr')}</a>`],
  ['顔認証・指紋認証がうまくいかない',
    `<p>端末の設定で、顔認証または指紋認証がオンになっているかご確認ください。マスクや手袋を外す、センサーの汚れを拭くなどで改善することがあります。</p>
     <p>続けて失敗したときは、端末のパスコードでも認証できます。</p>`],
  ['口座番号・パスワードがわからない',
    `<p>口座番号は、口座開設時にお送りした「口座開設のご案内」に記載しています。</p>
     <p>ログインパスワードをお忘れの場合は、オンライントレードの「パスワードをお忘れの方」から再設定できます。</p>
     <button type="button" class="wl-help-go" data-ext="オンライントレード（パスワードの再設定）">パスワードを再設定する${icon('ext')}</button>`],
  ['「ロックされています」と表示される',
    `<p>パスワードを続けて間違えると、安全のためログインを一時的に止めています。ロックの解除は、コンタクトセンターで承ります。</p>`],
];
function helpBody() {
  return `<ul class="wl-faq">${HELP.map(([q, a], i) => `<li>
      <button type="button" class="wl-faq-q" aria-expanded="false" aria-controls="wl-faq-${i}"><span>${q}</span>${icon('chevd')}</button>
      <div class="wl-faq-a" id="wl-faq-${i}" hidden>${a}</div>
    </li>`).join('')}</ul>
    <div class="wl-tel">
      <h3>お問い合わせ</h3>
      <p class="nm">大和証券 コンタクトセンター</p>
      <button type="button" class="wl-tel-no num" data-call>${g('phone')}${TEL}</button>
      <p class="tm">受付時間 平日 8:00〜18:00<span class="nw">（祝日・年末年始を除く）</span><br>通話料は無料です</p>
    </div>
    <button type="button" class="wl-help-faq" data-ext="大和証券 よくあるご質問">よくあるご質問を見る${icon('ext')}</button>`;
}
function openHelp() {
  const sh = readSheet({ cls: 'wl-help', title: 'ログインできない方へ', body: helpBody() }).el;
  sh.querySelectorAll('.wl-faq-q').forEach(q => q.addEventListener('click', () => {
    const open = q.getAttribute('aria-expanded') !== 'true';
    q.setAttribute('aria-expanded', String(open));
    sh.querySelector('#' + q.getAttribute('aria-controls')).hidden = !open;
  }));
  sh.querySelector('[data-call]').addEventListener('click', callSheet);
}
/* 電話番号を押したら、発信の確認(端末の電話アプリに当たる所。見本なので発信はしない) */
function callSheet() {
  const id = `wl-call-h${++sheetSeq}`;
  const sheet = openSheet({
    cls: 'wl-call', labelledby: id,
    html: `<h2 id="${id}">大和証券 コンタクトセンター</h2>
      <p class="no num">${TEL}</p>
      <p class="tm">受付時間 平日 8:00〜18:00<span class="nw">（祝日・年末年始を除く）</span><br>通話料は無料です</p>
      <div class="wl-call-btns">
        <button type="button" class="btn btn-white" data-sheet-close>キャンセル</button>
        <button type="button" class="btn btn-red" data-call-go>${g('phone')}電話をかける</button>
      </div>`,
  });
  sheet.el.querySelector('[data-call-go]').addEventListener('click', () => { sheet.close('ok'); toast('このモックからは電話をかけません'); });
}

/* ログインを押したら、パスキー認証のシートを出す。認証できたらカードを緑にしてホームへ */
const CANCELED = 'パスキー認証がキャンセルされました';
function mountLogin(root) {
  const scr = root.querySelector('.wl-login');
  const card = scr.querySelector('.wl-card');
  const go = scr.querySelector('.wl-go');
  const goT = go.querySelector('.wl-go-t');
  const label = scr.querySelector('.wl-pk');
  const err = scr.querySelector('.wl-err');
  const trouble = scr.querySelector('.wl-trouble');
  let t2 = 0;
  window.addEventListener('hashchange', () => {
    clearTimeout(t2);
    if (!location.hash.startsWith('#/login')) loginErr = '';
  }, { once: true });

  const setErr = text => {
    loginErr = text;
    err.innerHTML = text ? `${g('alert')}<span>${esc(text)}</span>` : '';
    trouble.hidden = !text;
  };
  const idle = () => {
    card.classList.remove('is-auth');
    go.disabled = false; goT.textContent = 'ログイン';
    label.textContent = 'パスキー認証';
  };
  go.addEventListener('click', () => {
    if (card.classList.contains('is-auth')) return;
    setErr('');
    card.classList.add('is-auth');
    go.disabled = true; goT.textContent = '認証中';
    label.textContent = '認証しています…';
    passkeySheet('login', {
      onDone: () => {
        card.classList.add('is-done');
        label.textContent = 'ログインしました';
        /* ボタンは回る印のまま、ホームの中身を読み込んでいることを伝える */
        goT.textContent = '読み込み中';
        /* ログイン画面を戻る先に残さない(本物のアプリと同じく、戻るでログイン画面に戻らない) */
        t2 = setTimeout(() => { loginErr = ''; location.replace('#/home'); }, 700);
      },
      onCancel: () => { idle(); setErr(CANCELED); go.focus({ preventScroll: true }); },
      /* 先にログインのボタンへフォーカスを戻しておく(ヘルプを閉じたとき、そこへ戻るように) */
      onHelp: () => { idle(); setErr(CANCELED); go.focus({ preventScroll: true }); openHelp(); },
    });
  });
  trouble.addEventListener('click', () => openHelp());
}

/* =========================================================
   新規登録
   ========================================================= */
/* 上の見出し(左上の戻る)。back が空なら戻るを出さない(完了の画面) */
const head = (title, back) => `<div class="scr-head wl-head">
    ${back ? `<button type="button" class="wl-back" data-wl-back="${back}" aria-label="戻る">${icon('chevl')}</button>` : ''}
    <h1>${title}</h1>
  </div>`;

/* 手順の印(1 規約の確認 → 2 口座の連携 → 3 パスキー登録)。cur は今の手順(1〜3) */
const STEP_NAMES = ['規約の確認', '口座の連携', 'パスキー登録'];
const stepper = cur => `<ol class="wl-stepper" aria-label="登録の手順">${STEP_NAMES.map((n, i) => {
  const st = i + 1 < cur ? 'done' : i + 1 === cur ? 'on' : '';
  return `<li class="${st}"${st === 'on' ? ' aria-current="step"' : ''}><span class="no num">${st === 'done' ? g('check') : i + 1}</span><span class="lb">${n}</span></li>`;
}).join('')}</ol>`;

/* ---- はじめてご利用の方へ:全体の流れと、口座の有無で分かれる2つのボタン ---- */
/* 説明の「|」は、行を折り返してよい文節の切れ目(<wbr> にする。文節の途中では折り返さない) */
const FLOW = [
  ['口座を開設する', 'スマートフォンで|本人確認書類を|撮影して|お申し込みいただけます。'],
  ['ログイン情報を受け取る', '口座開設が|完了すると、|ログインに|必要な情報を|メールで|お届けします。'],
  ['アプリに登録する', '指紋や顔認証（パスキー）を|登録すると、|次回から|かんたんに|ログインできます。'],
];
const wbr = s => s.replaceAll('|', '<wbr>');
function signupTop() {
  return `<section class="scr wl wl-signup">
    ${head('新規登録', 'top')}
    <div class="scr-body">
      <p class="wl-intro">D-Portのご利用には、大和証券の口座と<br>アプリへの登録が必要です。</p>
      <ol class="wl-steps">${FLOW.map(([t, d], i) => `<li>
        <span class="no num">${i + 1}</span>
        <div><b>${t}</b><p>${wbr(d)}</p></div>
      </li>`).join('')}</ol>
      <div class="wl-acts">
        <a class="btn btn-red" href="#/signup/terms" data-step>大和証券の口座をお持ちの方</a>
        <button type="button" class="btn btn-white wl-btn-ext" data-ext="大和証券 口座開設のお申し込み">口座をお持ちでない方${icon('ext')}</button>
      </div>
      <p class="wl-note">${wbr('口座開設の|お申し込みは、|大和証券の|Webサイトで|受け付けています。|最短で|翌営業日に|口座開設が|完了します。')}</p>
      <div class="wl-env">
        <h2>${g('device')}ご利用いただける端末</h2>
        <dl>
          <div><dt>iPhone</dt><dd>iOS 16.0以上</dd></div>
          <div><dt>Android</dt><dd>Android 10.0以上</dd></div>
        </dl>
        <p>${wbr('パスキー（顔認証・指紋認証）に|対応した|端末で|ご利用いただけます。|タブレット端末は|動作保証の|対象外です。')}</p>
      </div>
      <p class="wl-sub wl-sub-out">登録がお済みの方は <a href="#/login">ログイン</a></p>
    </div>
  </section>`;
}

/* ---- 手順1 規約等の確認 ---- */
/* 本文は [見出し, 段落 or 箇条書き(配列)...] の並び */
const DOCS = [
  { id: 'terms', title: 'D-Port利用規約', date: '2023年4月1日 制定 ／ 2025年4月15日 改定', body: [
    ['第1条（目的）', '本規約は、大和証券株式会社（以下「当社」といいます）が提供するスマートフォン向けアプリケーション「D-Port」（以下「本アプリ」といいます）の利用に関する条件を定めるものです。'],
    ['第2条（定義）', '本規約において使用する用語の意味は、次のとおりとします。',
      ['「お客様」とは、当社に証券総合取引口座を開設し、本規約に同意のうえ本アプリを利用する個人をいいます。',
       '「パスキー」とは、お客様の端末に保存され、顔認証・指紋認証等の端末の機能により本人確認を行う認証情報をいいます。',
       '「連携サービス」とは、当社および当社グループ会社が提供し、本アプリから残高等を照会できるサービスをいいます。']],
    ['第3条（利用登録）', 'お客様は、当社所定の方法により本アプリの利用登録を行うものとします。当社は、登録内容に不備がある場合、その他当社が不適当と判断した場合には、登録をお断りすることがあります。'],
    ['第4条（提供するサービス）', '本アプリでは、次のサービスを提供します。',
      ['資産残高・保有商品の照会', 'マーケット情報・ニュース等の提供', '当社および当社グループ会社からのお知らせ・クーポンの配信', '連携サービスの残高照会'],
      '本アプリでは、有価証券の売買注文および出金のお手続きはできません。これらのお手続きは、オンライントレードをご利用ください。'],
    ['第5条（認証情報の管理）', 'お客様は、本アプリへのログインに用いる端末およびパスキーを自己の責任で管理し、第三者に利用させてはなりません。当社は、パスキーによる認証が行われた場合、お客様ご本人による利用とみなします。'],
    ['第6条（提供する情報）', '本アプリで表示する時価・評価金額等は、表示時点で当社が取得した情報にもとづく参考値であり、その正確性・完全性を保証するものではありません。実際の売却金額とは異なる場合があります。'],
    ['第7条（禁止事項）', 'お客様は、本アプリの利用にあたり、次の行為をしてはなりません。',
      ['本アプリの改変、解析、リバースエンジニアリング等の行為', '当社または第三者の権利・利益を侵害する行為', '本アプリの運営を妨げる行為', '法令または公序良俗に反する行為']],
    ['第8条（サービスの変更・停止）', '当社は、システムの保守、通信回線の障害その他やむを得ない事由がある場合、事前に通知することなく、本アプリの全部または一部の提供を停止することがあります。'],
    ['第9条（免責）', '当社は、本アプリの利用または利用できなかったことによりお客様に生じた損害について、当社の故意または重大な過失による場合を除き、責任を負いません。'],
    ['第10条（規約の変更）', '当社は、民法第548条の4の規定にもとづき、本規約を変更することがあります。変更後の規約は、本アプリまたは当社Webサイトに掲載した時点から効力を生じます。'],
    ['第11条（準拠法・合意管轄）', '本規約は日本法に準拠します。本アプリに関して紛争が生じた場合には、東京地方裁判所を第一審の専属的合意管轄裁判所とします。'],
  ] },
  { id: 'privacy', title: '個人情報の取扱いについて', date: '2025年4月15日 改定', body: [
    ['1. 取得する情報', '当社は、本アプリの提供にあたり、次の情報を取得します。',
      ['お名前・口座番号等のお客様情報', '端末の機種・OSのバージョン等の端末情報', '本アプリの利用履歴（表示した画面、操作の日時など）'],
      '顔や指紋などの生体情報は端末の中だけで処理され、当社が取得・保存することはありません。'],
    ['2. 利用目的', '取得した情報は、次の目的の範囲内で利用します。',
      ['本アプリのサービスの提供およびご本人の確認', '不正利用の防止およびセキュリティの確保', '当社および当社グループ会社の商品・サービスのご案内', '本アプリの品質向上のための分析']],
    ['3. 第三者への提供', '法令にもとづく場合を除き、お客様の同意なく個人情報を第三者に提供することはありません。'],
    ['4. 共同利用', '当社は、当社Webサイトに掲載する範囲で、大和証券グループ各社と個人情報を共同して利用することがあります。'],
    ['5. 安全管理', '当社は、通信の暗号化、アクセス権限の管理など、個人情報の漏えい・滅失・き損を防ぐために必要かつ適切な措置を講じます。'],
    ['6. 開示等のご請求', `保有個人データの開示・訂正・利用停止等のご請求は、大和証券 コンタクトセンター（${TEL} 平日 8:00〜18:00）で受け付けます。`],
  ] },
  { id: 'send', title: '利用者情報の外部送信について', date: '2025年4月15日 改定', body: [
    [null, '本アプリは、電気通信事業法にもとづき、お客様の端末から外部へ送信される利用者情報を次のとおり公表します。'],
    ['不具合の調査', ['送信先：Google LLC（Firebase Crashlytics）', '送信する情報：端末の機種、OSのバージョン、アプリのバージョン、異常終了時の動作記録', '目的：アプリの異常終了の原因を調べ、修正するため']],
    ['プッシュ通知の配信', ['送信先：Google LLC（Firebase Cloud Messaging）、Apple Inc.（Apple Push Notification service）', '送信する情報：通知用の端末識別子', '目的：お知らせ・クーポンなどの通知を届けるため']],
    ['利用状況の分析', ['送信先：Google LLC（Google Analytics for Firebase）', '送信する情報：表示した画面、操作の日時、端末の言語設定', '目的：使われ方を分析し、画面の改善に役立てるため']],
    [null, '通知はアカウント画面の「設定一覧」からいつでも停止できます。'],
  ] },
];
/* 箇条書きは番号付き。「項目：内容」だけの並び(外部送信の公表事項)は、項目と内容の表にする */
const listHtml = p => p.every(x => x.includes('：'))
  ? `<dl>${p.map(x => { const [k, ...v] = x.split('：'); return `<div><dt>${k}</dt><dd>${v.join('：')}</dd></div>`; }).join('')}</dl>`
  : `<ol>${p.map(x => `<li>${x}</li>`).join('')}</ol>`;
/* 「D-Port」はハイフンの所で折り返さない */
const docHtml = d => `<p class="wl-doc-date">${d.date}</p>${d.body.map(([h, ...parts]) => `<section>
    ${h ? `<h3>${h}</h3>` : ''}${parts.map(p => Array.isArray(p) ? listHtml(p) : `<p>${p}</p>`).join('')}
  </section>`).join('').replaceAll('D-Port', '<span class="nw">D-Port</span>')}<p class="wl-doc-end">大和証券株式会社</p>`;

/* 書面は、本文を最後まで送ると「確認済み」になる。3つとも確認済みになるまで、同意のチェックは付けられない
   (本物の証券会社のアプリと同じく、読まずに同意できないようにする) */
const unread = () => DOCS.filter(d => !reg.read.has(d.id)).length;
const rdMark = id => reg.read.has(id) ? `${g('check')}確認済み` : '未確認';
const hintHtml = (warn = false) => warn
  ? `${g('alert')}<span>未確認の書面があります（残り${unread()}件）</span>`
  : `<span>各書面を最後までお読みいただくと「確認済み」になり、同意のチェックができるようになります。</span>`;
function signupTerms() {
  const all = !unread();
  return `<section class="scr wl wl-signup wl-flow">
    ${head('新規登録', '#/signup')}
    <div class="scr-body">
      ${stepper(1)}
      <h2 class="wl-h">規約等の確認</h2>
      <p class="wl-p">D-Portのご利用にあたり、以下の内容をご確認のうえ、同意してください。</p>
      <ul class="wl-docs">${DOCS.map(d => `<li><button type="button" data-doc="${d.id}">
        ${g('doc', 'dc')}<span class="t">${d.title}<span class="rd${reg.read.has(d.id) ? ' on' : ''}">${rdMark(d.id)}</span></span>${icon('chevr', 'cv')}
      </button></li>`).join('')}</ul>
      <p class="wl-hint" id="wl-hint" aria-live="polite"${all ? ' hidden' : ''}>${hintHtml()}</p>
      <button type="button" class="wl-agree" role="checkbox" aria-checked="${reg.agreed}" aria-disabled="${!all}" aria-describedby="wl-hint"><span class="box">${g('check')}</span><span>上記の内容を確認し、同意します</span></button>
    </div>
    <div class="wl-foot"><button type="button" class="btn btn-red" data-next="#/signup/link"${reg.agreed ? '' : ' disabled'}>同意して次へ</button></div>
  </section>`;
}
function mountTerms(root) {
  const scr = root.querySelector('.wl-flow');
  const agree = scr.querySelector('.wl-agree');
  const hint = scr.querySelector('.wl-hint');
  const next = scr.querySelector('[data-next]');
  let warnTimer = 0;
  window.addEventListener('hashchange', () => clearTimeout(warnTimer), { once: true });
  const setAgree = on => { reg.agreed = on; agree.setAttribute('aria-checked', String(on)); next.disabled = !on; };
  agree.addEventListener('click', () => {
    if (unread()) {
      /* まだ読んでいない書面があるときは、チェックを付けずに理由を赤く出す(少したったら元の案内に戻す) */
      clearTimeout(warnTimer);
      hint.classList.remove('is-warn'); void hint.offsetWidth;
      hint.classList.add('is-warn'); hint.innerHTML = hintHtml(true);
      warnTimer = setTimeout(() => { hint.classList.remove('is-warn'); hint.innerHTML = hintHtml(); }, 2400);
      return;
    }
    setAgree(!reg.agreed);
  });
  /* 書面を確認済みにする(一覧の印・案内・同意のチェックをその場で更新する。シートを閉じると見える) */
  const markRead = id => {
    if (reg.read.has(id)) return false;
    reg.read.add(id);
    const rd = scr.querySelector(`[data-doc="${id}"] .rd`);
    rd.classList.add('on'); rd.innerHTML = rdMark(id);
    const all = !unread();
    clearTimeout(warnTimer); hint.classList.remove('is-warn');
    hint.hidden = all; hint.innerHTML = hintHtml();
    agree.setAttribute('aria-disabled', String(!all));
    return true;
  };
  scr.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => {
    const d = DOCS.find(x => x.id === b.dataset.doc);
    const done = reg.read.has(d.id);
    const sh = readSheet({
      cls: 'wl-doc', title: d.title, body: docHtml(d),
      foot: `<p class="wl-rd-prog${done ? ' on' : ''}" aria-live="polite">${done ? `${g('check')}確認済みです` : `${icon('chevd')}最後までスクロールしてください`}</p>`,
    }).el;
    if (done) return;
    /* 本文を下の端まで送ったら確認済みにする(短くて送る必要のない画面では、開いたときに確認済みにする) */
    const body = sh.querySelector('.wl-rd-body');
    const prog = sh.querySelector('.wl-rd-prog');
    const check = () => {
      if (body.scrollTop + body.clientHeight < body.scrollHeight - 12) return;
      body.removeEventListener('scroll', check);
      if (markRead(d.id)) { prog.classList.add('on'); prog.innerHTML = `${g('check')}確認済みになりました`; }
    };
    body.addEventListener('scroll', check, { passive: true });
    requestAnimationFrame(check);
  }));
}

/* ---- 手順2 口座の連携(オンライントレードの確認画面で「許可する」を押すと連携できる) ---- */
const PERMS = ['資産残高・保有商品の照会', 'お取引の履歴の照会', 'お知らせ・クーポンの受け取り'];
function signupLink() {
  const done = reg.linked;
  return `<section class="scr wl wl-signup wl-flow">
    ${head('新規登録', '#/signup/terms')}
    <div class="scr-body">
      ${stepper(2)}
      <h2 class="wl-h">口座の連携</h2>
      <p class="wl-p">オンライントレードで本人確認を行い、お持ちの口座をD-Portと連携します。</p>
      <div class="wl-link-vis" aria-hidden="true">
        <span class="tile dp">D-Port</span>
        <span class="ar${done ? ' on' : ''}">${done ? g('check') : g('swap')}</span>
        <span class="tile ot">オンライン<br>トレード</span>
      </div>
      ${done ? `<div class="wl-linked" role="status">
          <p class="hd">${g('check')}口座の連携が完了しました</p>
          <dl>${ACCT_ROWS}</dl>
        </div>`
      : `<ul class="wl-bul">
          <li>オンライントレードの確認画面が開きます。ログインしていない場合は、先にログイン画面が表示されます。</li>
          <li>連携すると、資産残高やお知らせをD-Portで確認できるようになります。</li>
          <li>D-Portから注文や出金はできません。お取引はオンライントレードをご利用ください。</li>
        </ul>
        <p class="wl-err wl-link-err" role="alert"></p>`}
    </div>
    <div class="wl-foot">${done
      ? '<button type="button" class="btn btn-red" data-next="#/signup/passkey">次へ</button>'
      : '<button type="button" class="btn btn-red wl-link-go">オンライントレードで連携する</button>'}</div>
  </section>`;
}
const linkSheetHtml = id => `<div class="wl-ln-bar"><button type="button" class="wl-ln-done" data-sheet-close>キャンセル</button><span class="url">${g('lock')}<span class="num">www.daiwa.jp</span></span></div>
    <div class="wl-ln-body">
      <p class="wl-ln-brand">大和証券 オンライントレード</p>
      <h2 id="${id}">D-Portとの連携</h2>
      <p class="wl-ln-lead">次の口座の情報を、アプリ「D-Port」で表示できるようにします。</p>
      <dl class="wl-ln-acct">${ACCT_ROWS}</dl>
      <h3>D-Portに許可すること</h3>
      <ul class="wl-ln-perm">${PERMS.map(p => `<li>${g('check')}${p}</li>`).join('')}</ul>
      <p class="wl-ln-note">注文・出金・お客様情報の変更は許可されません。連携は、オンライントレードの「お客様情報」からいつでも解除できます。</p>
      <div class="wl-ln-btns">
        <button type="button" class="btn btn-white" data-sheet-close>キャンセル</button>
        <button type="button" class="btn btn-red wl-ln-ok"><span class="wl-spin" aria-hidden="true"></span><span class="t">許可する</span></button>
      </div>
    </div>`;
function mountLink(root) {
  const scr = root.querySelector('.wl-flow');
  const go = scr.querySelector('.wl-link-go');
  if (!go) return;
  const err = scr.querySelector('.wl-link-err');
  go.addEventListener('click', () => {
    err.innerHTML = '';
    const id = `wl-ln-h${++sheetSeq}`;
    let timer = 0;
    const sheet = openSheet({
      cls: 'wl-ln', labelledby: id, html: linkSheetHtml(id),
      onClose: r => {
        clearTimeout(timer);
        if (r === 'cancel') err.innerHTML = `${g('alert')}<span>連携がキャンセルされました。もう一度お試しください。</span>`;
        if (r !== 'ok') return;
        /* 連携できたら、この手順の画面を「完了」の表示に描き直す */
        reg.linked = true;
        root.innerHTML = signupLink();
        mountFlow(root);
        root.querySelector('[data-next]').focus({ preventScroll: true });
      },
    });
    const ok = sheet.el.querySelector('.wl-ln-ok');
    ok.addEventListener('click', () => {
      if (ok.disabled) return;
      ok.disabled = true; ok.classList.add('is-busy'); ok.querySelector('.t').textContent = '連携しています';
      timer = setTimeout(() => sheet.close('ok'), 900);
    });
  });
}

/* ---- 手順3 パスキーの登録 ---- */
const MERITS = [
  ['lock', 'パスワードより安全', 'パスキーは端末の中に保存され、偽のWebサイトでは使えないため、フィッシング詐欺の被害を防げます。'],
  ['touch', 'かんたんにログイン', '顔や指をかざすだけで、パスワードを入力せずにログインできます。'],
  ['shield', '生体情報は送られません', '顔や指紋のデータは端末の中だけで使われ、大和証券に送られることはありません。'],
];
function signupPasskey() {
  return `<section class="scr wl wl-signup wl-flow">
    ${head('新規登録', '#/signup/link')}
    <div class="scr-body">
      ${stepper(3)}
      <h2 class="wl-h">パスキーの登録</h2>
      <p class="wl-p">次回から、顔認証や指紋認証でD-Portにログインできるようになります。</p>
      <div class="wl-pk-vis" aria-hidden="true">${FINGER}${FACE}</div>
      <ul class="wl-merits">${MERITS.map(([ic, t, d]) => `<li><span class="mi">${g(ic)}</span><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ul>
      <p class="wl-err wl-pk-err" role="alert"></p>
    </div>
    <div class="wl-foot"><button type="button" class="btn btn-red wl-pk-go"><span class="wl-spin" aria-hidden="true"></span><span class="t">パスキーを登録する</span></button></div>
  </section>`;
}
function mountPasskey(root) {
  const scr = root.querySelector('.wl-flow');
  const go = scr.querySelector('.wl-pk-go');
  const err = scr.querySelector('.wl-pk-err');
  go.addEventListener('click', () => {
    if (go.disabled) return;
    err.innerHTML = '';
    go.disabled = true; go.classList.add('is-busy');
    passkeySheet('create', {
      onDone: () => { reg.passkey = true; location.replace('#/signup/done'); },
      onCancel: () => {
        go.disabled = false; go.classList.remove('is-busy');
        err.innerHTML = `${g('alert')}<span>パスキーの登録がキャンセルされました。もう一度お試しください。</span>`;
      },
    });
  });
}

/* ---- 登録完了 ---- */
const CAN = [
  ['wallet', '資産をひと目で確認', '大和証券の口座と連携サービスの資産を、まとめて確認できます。'],
  ['globe', 'マーケット情報をチェック', '国内外の指数・為替・ニュース・マーケット動画を見られます。'],
  ['bell', 'お知らせ・クーポンを受け取る', '大和証券グループからのお知らせや、利用者特典が届きます。'],
];
function signupDone() {
  return `<section class="scr wl wl-signup wl-flow wl-done">
    ${head('登録完了', '')}
    <div class="scr-body">
      <div class="wl-done-mark" aria-hidden="true"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="33"/><path d="M21 37.5 31.5 48 52 26"/></svg></div>
      <h2 class="wl-h">登録が完了しました</h2>
      <p class="wl-p">${NAME} 様、D-Portへようこそ。<br>次回からは、パスキー認証でかんたんにログインできます。</p>
      <div class="wl-can">
        <h3>D-Portでできること</h3>
        <ul>${CAN.map(([ic, t, d]) => `<li><span class="mi">${icon(ic)}</span><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ul>
      </div>
    </div>
    <div class="wl-foot"><button type="button" class="btn btn-red" data-home>はじめる</button></div>
  </section>`;
}

/* 新規登録の画面に共通の動き:左上の戻る、次へ、手順の画面へのリンク、はじめる */
function mountFlow(root) {
  const scr = root.querySelector('.wl-signup');
  /* 中身を上へ送ったら、見出しの下に細い線を出す(見出しと中身の境目が分かるように) */
  const hd = scr.querySelector('.wl-head');
  const body = scr.querySelector('.scr-body');
  const edge = () => hd.classList.toggle('is-sc', body.scrollTop > 2);
  body.addEventListener('scroll', edge, { passive: true });
  edge();
  scr.querySelector('[data-wl-back]')?.addEventListener('click', e => {
    const to = e.currentTarget.dataset.wlBack;
    /* はじめてご利用の方へ の戻る:アプリの中から来ていればその画面(はじめの画面・ログイン)へ、URL を直接開いたときははじめの画面へ */
    if (to === 'top') goBack('#/welcome'); else location.replace(to);
  });
  scr.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', () => location.replace(b.dataset.next)));
  scr.querySelectorAll('a[data-step]').forEach(a => a.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); location.replace(a.getAttribute('href'));
  }));
  scr.querySelector('[data-home]')?.addEventListener('click', () => { resetReg(); location.replace('#/home'); });
}

/* 手順を飛ばして URL で開かれたときは、まだ済んでいない最初の手順を出す(URL もそれに直す) */
const SIGNUP = {
  '': [signupTop],
  terms: [signupTerms, mountTerms],
  link: [signupLink, mountLink, () => reg.agreed],
  passkey: [signupPasskey, mountPasskey, () => reg.linked],
  done: [signupDone, null, () => reg.passkey],
};
const firstTodo = () => !reg.agreed ? 'terms' : !reg.linked ? 'link' : !reg.passkey ? 'passkey' : 'done';
function signup(step) {
  let s = step;
  if (!Object.hasOwn(SIGNUP, s)) return null;
  if (SIGNUP[s][2] && !SIGNUP[s][2]()) {
    s = firstTodo();
    history.replaceState(history.state, '', '#/signup/' + s);
  }
  const [html, mount] = SIGNUP[s];
  return {
    key: 'signup/' + s,
    html: html(),
    mount: root => { mountFlow(root); mount && mount(root); },
  };
}

export function render(sub) {
  const [name, ...rest] = sub;
  if (name === 'welcome' && !rest.length) {
    resetReg();
    return { html: welcome() };
  }
  if (name === 'login' && !rest.length) return { html: login(), mount: mountLogin };
  if (name === 'signup' && rest.length <= 1) return signup(rest[0] || '');
  return null;
}
