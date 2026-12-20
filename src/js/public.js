/* public.js — 公開版だけに足す、「非公式のモック」であることのお知らせ
   スマホ(画面いっぱいで出すとき)は枠の下の一文が見えないので、開いたときに一度だけ(タブを閉じるまで)お知らせを出す */
const KEY = 'pub-note-ok';
const framed = matchMedia('(min-width:520px) and (min-height:700px)').matches;
const shot = new URLSearchParams(location.search).has('shot');
let seen = false;
try { seen = sessionStorage.getItem(KEY) === '1'; } catch { /* 保存できない設定のときは毎回出す */ }

if (!framed && !shot && !seen) {
  const dim = document.createElement('div');
  dim.className = 'pub-dim';
  dim.innerHTML = `<div class="pub-box" role="dialog" aria-modal="true" aria-labelledby="pub-h">
      <h2 id="pub-h">大和証券の公式アプリではありません</h2>
      <p>このページは、大和証券のアプリ「D-Port」の画面を学習用に再現した、非公式のモックです。大和証券株式会社とは関係ありません。</p>
      <p>金額・株価・ニュースはすべて見本です。どこにも接続せず、入力した内容も送信しません。</p>
      <button type="button" class="btn btn-red">わかりました</button>
    </div>`;
  document.body.append(dim);
  const ok = dim.querySelector('button');
  ok.addEventListener('click', () => {
    try { sessionStorage.setItem(KEY, '1'); } catch { /* 保存できなくても閉じる */ }
    dim.remove();
  });
  ok.focus();
}
