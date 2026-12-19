/* notice.js — お知らせ(下のタブ「お知らせ」)
   #/notice       お知らせの一覧(上の札で 重要・キャンペーン などに絞り込める)
   #/notice/<id>  その本文。開いたお知らせは既読にする(store.js で覚える。下のタブのバッジの数も減る) */
import { tabbar, icon, esc } from '../ui.js';
import { NOTICES } from '../data.js';
import { isUnread, markRead, resetRead } from '../store.js';

/* 絞り込みの札 */
const FILTERS = ['すべて', '重要', 'キャンペーン', 'お知らせ', 'マーケット'];
let filter = 'すべて';
const inFilter = n => filter === 'すべて' || n.cat === filter;

/* 一覧の縦の位置。本文から一覧へ戻ったとき(戻るボタン・ブラウザの戻る)だけ、元の所を出す。
   直前の URL は hashchange で覚える(このモジュールは main.js より先に読まれるので、画面の切り替えより前に届く) */
let listTop = 0, prevHash = '';
addEventListener('hashchange', e => { prevHash = new URL(e.oldURL).hash; });
/* 本文の「‹」「お知らせ一覧に戻る」：一覧の行から開いたときは、履歴を積まずにブラウザの戻ると同じ動きにする
   (積むと、そのあと端末の戻るで本文に戻ってしまうため) */
let openedHere = false;

/* ログアウトしたときに、覚えていたこと(既読・絞り込み・縦の位置)を消す(account.js から呼ぶ) */
export function reset() { resetRead(); filter = 'すべて'; listTop = 0; }

/* 題が「【」「「」などの始めのかっこで始まるときは、かっこの左の空きのぶん左へ出して、札や日付と左をそろえる */
const hang = t => /^[【「『（〔［〈《]/.test(t);

/* 本文の見本(お知らせごと。無いものは共通の文面) */
const BODY = {
  1: ['いつもA-Portをご利用いただき、誠にありがとうございます。',
    'ゴールデンウィーク期間中は、システムメンテナンスのため、下記の時間帯に一部のサービスを停止いたします。',
    '【停止日時】{2025年5月3日（土）22:00} 〜 {5月4日（日）6:00}\n【対象】A-Portアプリのすべての機能（資産情報の表示、連携サービスへのログインなど）',
    'お客様にはご不便をおかけしますが、何卒ご理解賜りますようお願い申し上げます。'],
  2: ['A-Portをご利用いただいているお客様に、利用者特典クーポンを配信しました。',
    'ホーム画面の「アプリ限定コンテンツ」からクーポンをご確認いただけます。',
    '【有効期限】{2025年6月30日（月）}まで\n※クーポンの内容は、お客様によって異なる場合があります。'],
  3: ['A-Portアプリの新しいバージョン(ver.2.4.0)を公開しました。',
    '【主な変更点】\n・マーケット画面に「コンテンツ」タブを追加しました\n・資産情報の表示を速くしました\n・軽微な不具合を修正しました',
    'App Store / Google Play から最新のバージョンに更新してご利用ください。'],
  4: ['マーケット画面の「コンテンツ」タブから、{「株chat」}をご利用いただけるようになりました。',
    '話題の銘柄や最新の株価材料について、AIにチャットで質問すると、すぐに回答が届きます。',
    '※AIの回答は情報の提供を目的としたもので、特定の銘柄の売買をおすすめするものではありません。投資に関する最終的なご判断は、お客様ご自身でお願いいたします。'],
  5: ['A-Portアプリへのログインが、パスキー認証に対応しました。',
    'パスキーを登録すると、パスワードを入力することなく、顔認証や指紋認証でかんたんにログインできます。',
    'アカウント画面の「設定一覧」→「パスキー（生体認証）の管理」から登録できます。'],
  6: ['いつもA-Portをご利用いただき、誠にありがとうございます。',
    '{2025年4月1日（火）}より、一部のお取引にかかる手数料を改定いたしました。改定後の手数料は、ABC証券のホームページの「手数料一覧」でご確認いただけます。',
    '新年度も、A-Portをよろしくお願い申し上げます。'],
  7: ['{3月23日（日）}に実施したシステムメンテナンスは、予定どおり完了しました。',
    '現在は、すべてのサービスを通常どおりご利用いただけます。メンテナンス中はご不便をおかけし、誠に申し訳ございませんでした。',
    '今後ともA-Portをよろしくお願い申し上げます。'],
};
/* 本文の1段落を HTML に。\n で行を分け(1行ずつ .ln)、「・」で始まる行は箇条書き(2行目以降を「・」の後ろにそろえる .li)。
   {…} はその中で折り返さない(日付などが割れないように) */
const line = l => `<span class="${l.startsWith('・') ? 'li' : 'ln'}">${esc(l).replace(/\{(.+?)\}/g, '<span class="nw">$1</span>')}</span>`;
const para = t => `<p>${t.split('\n').map(line).join('')}</p>`;
const bodyOf = n => BODY[n.id] || [
  'いつもA-Portをご利用いただき、誠にありがとうございます。',
  '本件の詳細につきましては、ABC証券のホームページをご覧ください。',
  '今後ともA-Portをよろしくお願い申し上げます。',
];

/* 分類の札の色 */
const CAT = { '重要': 'imp', 'キャンペーン': 'cp', 'マーケット': 'mk', 'お知らせ': '' };

function row(n) {
  const un = isUnread(n);
  return `<li data-cat="${esc(n.cat)}"${inFilter(n) ? '' : ' hidden'}>
    <a class="nt-row${un ? ' unread' : ''}" href="#/notice/${n.id}">
      <span class="nt-mark" aria-hidden="true"></span>
      <span class="nt-main">
        <span class="nt-meta"><span class="nt-cat ${CAT[n.cat] ?? ''}">${esc(n.cat)}</span><span class="num">${esc(n.date)}</span>${un ? '<span class="nt-sr">未読</span>' : ''}</span>
        <span class="nt-ttl${hang(n.title) ? ' hang' : ''}">${esc(n.title)}</span>
      </span>
      ${icon('chevr', 'chev')}
    </a></li>`;
}

function listPage() {
  return {
    key: 'notice/',
    html: `<section class="scr nt">
      <div class="scr-head nt-head">
        <h1 class="scr-title">お知らせ</h1>
        <div class="nt-fwrap"><div class="nt-filters" role="tablist" aria-label="お知らせの分類">${FILTERS.map(f =>
          `<button role="tab" class="nt-f${f === filter ? ' on' : ''}" aria-selected="${f === filter}" data-f="${esc(f)}">${esc(f)}</button>`).join('')}</div></div>
      </div>
      <div class="scr-body nt-body">
        <ul class="card nt-list">${NOTICES.map(row).join('')}</ul>
        <p class="nt-empty" hidden>このお知らせはありません</p>
        <p class="nt-note">過去90日分のお知らせを表示しています</p>
      </div>
      ${tabbar('notice')}
    </section>`,
    mount(root) {
      const sec = root.querySelector('.nt'), body = sec.querySelector('.nt-body');
      /* 本文から戻ってきたら、離れる前の縦の位置に戻す(ほかの画面から来たときは一番上から。前の値は忘れる)。動かすたびに覚えておく */
      if (/^#\/notice\/./.test(prevHash) && listTop) body.scrollTop = listTop;
      else listTop = 0;
      body.addEventListener('scroll', () => { listTop = body.scrollTop; }, { passive: true });
      /* 行を押して本文を開いたことを覚える(本文の戻るボタンで使う) */
      sec.querySelector('.nt-list').addEventListener('click', e => { if (e.target.closest('.nt-row')) openedHere = true; });
      /* 札の列：右端に続きがあるうちは白いぼかしを出す。札を選んだら、その札が見える所まで横にずらす */
      const wrap = sec.querySelector('.nt-fwrap'), bar = sec.querySelector('.nt-filters');
      const fade = () => wrap.classList.toggle('end', bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 1);
      const reveal = (b, behavior) => {
        const l = b.offsetLeft - 16, r = b.offsetLeft + b.offsetWidth + 16 - bar.clientWidth;
        if (bar.scrollLeft > l) bar.scrollTo({ left: l, behavior });
        else if (bar.scrollLeft < r) bar.scrollTo({ left: r, behavior });
      };
      bar.addEventListener('scroll', fade, { passive: true });
      /* 札を押したら、その分類だけを出す */
      bar.addEventListener('click', e => {
        const b = e.target.closest('[data-f]'); if (!b) return;
        reveal(b, 'smooth');
        filter = b.dataset.f;
        sec.querySelectorAll('.nt-f').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
        let shown = 0;
        sec.querySelectorAll('.nt-list li').forEach(li => { const hide = filter !== 'すべて' && li.dataset.cat !== filter; li.hidden = hide; if (!hide) shown++; });
        sec.querySelector('.nt-list').hidden = !shown;
        sec.querySelector('.nt-empty').hidden = !!shown;
      });
      /* 選ばれている札が見える所まで横にずらす */
      const on = sec.querySelector('.nt-f.on');
      if (on) reveal(on, 'instant');
      fade();
      if (!sec.querySelectorAll('.nt-list li:not([hidden])').length) {
        sec.querySelector('.nt-list').hidden = true; sec.querySelector('.nt-empty').hidden = false;
      }
    },
  };
}

function detailPage(n) {
  markRead(n.id);
  /* 前後のお知らせは、一覧で選んでいる絞り込みの中で動く(絞り込みに入らないものを直接開いたときは全件で) */
  const list = inFilter(n) ? NOTICES.filter(inFilter) : NOTICES;
  const i = list.indexOf(n), prev = list[i - 1], next = list[i + 1];
  /* 一覧の行から、たった今開いたか(そのときだけ戻るボタンをブラウザの戻ると同じにする) */
  const canBack = openedHere && prevHash === '#/notice';
  openedHere = false;
  return {
    key: 'notice/' + n.id,
    html: `<section class="scr nt nt-detail">
      <div class="scr-head nt-bar">
        <a class="nt-back" href="#/notice" aria-label="お知らせ一覧に戻る">${icon('chevl')}</a>
        <h1 class="scr-title">お知らせ</h1>
      </div>
      <div class="scr-body nt-body">
        <article class="card nt-art">
          <div class="nt-meta"><span class="nt-cat ${CAT[n.cat] ?? ''}">${esc(n.cat)}</span><span class="num">${esc(n.date)}</span></div>
          <h2${hang(n.title) ? ' class="hang"' : ''}>${esc(n.title)}</h2>
          <div class="nt-text">${bodyOf(n).map(para).join('')}</div>
          <p class="nt-sign">ABC証券株式会社</p>
        </article>
        <nav class="nt-pager">
          ${prev ? `<a href="#/notice/${prev.id}">${icon('chevl')}<span>新しいお知らせ</span></a>` : '<span></span>'}
          ${next ? `<a href="#/notice/${next.id}"><span>古いお知らせ</span>${icon('chevr')}</a>` : '<span></span>'}
        </nav>
        <a class="btn btn-white nt-backbtn" href="#/notice">お知らせ一覧に戻る</a>
      </div>
      ${tabbar('notice')}
    </section>`,
    mount(root) {
      if (canBack) root.querySelectorAll('.nt-back, .nt-backbtn').forEach(a => a.addEventListener('click', e => { e.preventDefault(); history.back(); }));
    },
  };
}

export function render(sub) {
  if (!sub.length) { openedHere = false; return listPage(); }
  if (sub.length === 1) {
    const n = NOTICES.find(x => String(x.id) === sub[0]);
    if (n) return detailPage(n);
  }
  return null;
}
