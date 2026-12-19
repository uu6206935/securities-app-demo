/* market.js — マーケット(下のタブ「マーケット」)
   上のタブ: ウォッチリスト / 指標・指数 / 銘柄検索 / ランキング / 為替 / ニュース / コンテンツ
   URL は #/market/<tab>
     #/market/search/<語>      銘柄検索(入力欄に語を入れた状態で開く)
     #/market/ranking/<番号>   ランキング(種類の番号。0=値上がり率) */
import { tabbar, toptabs, revealTab, spark, icon, esc, toast } from '../ui.js';
import { INDICES, WATCH, RANKING, FX, NEWS, VIDEO_TABS, VIDEOS } from '../data.js';

const TABS = [
  ['watchlist', 'ウォッチリスト'], ['index', '指標・指数'], ['search', '銘柄検索'], ['ranking', 'ランキング'],
  ['fx', '為替'], ['news', 'ニュース'], ['contents', 'コンテンツ'],
].map(([k, l]) => [k, l, '#/market/' + k]);

const TIME = '11/22 15:15';   // 見本の時刻(指標・指数と同じ)
const LINE = { red: '#d01c3c', blue: '#2063cc' };   // 帯カードの折れ線の色(参考画像から)

/* ---- 指標・指数 ---- */

/* 参考画像の折れ線をなぞった形(どの指数も同じ形)。点線より下から始まり、すぐ上がってギザギザし、横幅の半分ほどで終わる。
   座標は 87×36 の箱の中の px */
const IDX_LINE = [[4.5, 33.3], [11.6, 10.5], [14.8, 14.9], [19.1, 12.4], [22.9, 3.6], [25.4, 6.5], [28.8, 3], [32, 7],
  [35.4, 2], [39.1, 8.6], [42.9, 11.1], [47.3, 12.8], [51, 12.4]];
const IDX_BASE = 27.6;   // 点線の高さ(前日終値)
function idxSpark(color) {
  return `<svg class="sp" width="87" height="36" viewBox="0 0 87 36" aria-hidden="true">
    <line x1="0.5" x2="86.5" y1="${IDX_BASE}" y2="${IDX_BASE}" stroke="${color}" stroke-width="1" stroke-dasharray="2.8 1.2"/>
    <polyline points="${IDX_LINE.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/* 赤/青の帯カード1枚(指標・指数) */
function idxCard(x) {
  return `<li class="gcard ${x.tone} mk-card" data-toast="${esc(x.name)}のチャートを開きます(見本)">
    <b class="nm">${esc(x.name)}</b><span class="tm num">${x.time}</span>
    ${idxSpark(LINE[x.tone])}
    <b class="vl num">${x.value}</b><span class="ch num">${x.chg}</span>
  </li>`;
}

/* ---- ウォッチリスト ---- */
function watchCard(x) {
  return `<li class="gcard ${x.tone} mk-card mk-wcard" data-toast="${esc(x.name)}の詳しい画面を開きます(見本)">
    <b class="nm">${esc(x.name)}</b><span class="cd num">${x.code}　${esc(x.market)}</span>
    <span class="sp">${spark(x.s, { w: 84, h: 26, color: LINE[x.tone], span: .62, width: 1.3, pad: 2 })}</span>
    <span class="tm num">${TIME}</span>
    <b class="vl num">${x.price}</b><span class="ch num">${x.chg}</span>
  </li>`;
}
const watchBody = () => `
  <div class="mk-bar">
    <button class="mk-sel" data-toast="ウォッチリストを切り替えます(見本)">ウォッチリスト1${icon('chevd')}</button>
    <span class="mk-cnt">${WATCH.length}銘柄</span>
    <button class="mk-edit" data-toast="ウォッチリストを編集します(見本)">編集</button>
  </div>
  <ul class="mk-list mk-wlist">${WATCH.map(watchCard).join('')}</ul>
  <div class="mk-foot"><a class="btn btn-white mk-add" href="#/market/search">${icon('plus')}銘柄を追加</a></div>`;

/* ---- 銘柄検索 ---- */
/* 全角の英数字を半角に、ひらがなをカタカナに、英字を小文字にそろえて比べる */
const norm = s => String(s)
  .replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
  .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
  .toLowerCase().trim();
/* 候補になる銘柄(ウォッチリストとランキングのすべての種類から。コードの重なりは除く)。RANK_MORE は下で決めるので、初めて探すときに作る */
let STOCKS = null;
const stocks = () => STOCKS ??= [...WATCH, ...RANKING.rows, ...Object.values(RANK_MORE).flat()]
  .filter((x, i, a) => a.findIndex(y => y.code === x.code) === i)
  .map(({ sub, ...x }) => x);   // 売買代金などの添え書きは、ランキングの中だけのもの
function findStocks(q) {
  const k = norm(q);
  if (!k) return [];
  return stocks().filter(x => x.code.startsWith(k) || norm(x.name).includes(k) || norm(x.market).includes(k));
}
const KEYWORDS = ['ABC', 'トヨタ', 'ソニー', '9984', '東京エレクトロン'];   // 長い札を最後にして、右端で切れて見えることで横にずらせると分かるように

/* 一覧の1行(銘柄検索・ランキングで共通)。rank は順位、label は右下の小さな数字の見出し(売買代金など) */
function stockRow(x, rank, label) {
  const tone = x.chg.startsWith('-') ? 'dn' : 'up';
  return `<li><a class="mk-row" href="#" data-toast="${esc(x.name)}の詳しい画面を開きます(見本)">
    ${rank ? `<span class="rk num${rank <= 3 ? ' top' : ''}">${rank}</span>` : ''}
    <span class="l"><b class="nm">${esc(x.name)}</b><span class="cd num">${x.code}　${esc(x.market)}</span></span>
    <span class="r"><b class="pr num">${x.price}</b><span class="ch num ${tone}">${x.chg}</span>${x.sub ? `<span class="sb num">${esc(label || '')} ${esc(x.sub)}</span>` : ''}</span>
  </a></li>`;
}
function searchResult(q) {
  if (!norm(q)) {
    return `<h2 class="mk-h">よく検索されるキーワード</h2>
      <div class="mk-kw">${KEYWORDS.map(k => `<button class="pill gray" data-kw="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <h2 class="mk-h">最近チェックした銘柄</h2>
      <ul class="mk-rows">${WATCH.map(x => stockRow(x)).join('')}</ul>`;
  }
  const hit = findStocks(q);
  return `<h2 class="mk-h">検索結果 <span class="num">${hit.length}</span>件</h2>` + (hit.length
    ? `<ul class="mk-rows">${hit.map(x => stockRow(x)).join('')}</ul>`
    : `<p class="mk-none">「${esc(q)}」に当てはまる銘柄が見つかりませんでした。<br>銘柄名の一部や4けたのコードで探してください。</p>`);
}
const searchBody = q => `
  <div class="mk-sform">
    <label class="mk-sbox">${icon('search')}
      <input type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="銘柄名・コードを入力" value="${esc(q)}" aria-label="銘柄名・コード">
      <button type="button" class="mk-clr" aria-label="入力を消す"${norm(q) ? '' : ' hidden'}>${icon('close')}</button>
    </label>
  </div>
  <div class="mk-sres">${searchResult(q)}</div>`;

/* 入力に合わせて候補を出し直す(URL も書き換えて、開き直しても同じ語が残るようにする) */
function mountSearch(root) {
  const inp = root.querySelector('.mk-sbox input'), res = root.querySelector('.mk-sres'), clr = root.querySelector('.mk-clr');
  const update = () => {
    const q = inp.value, has = !!norm(q);   // 空白だけのときは、何も入れていないのと同じ扱い
    res.innerHTML = searchResult(q);
    clr.hidden = !has;
    history.replaceState(null, '', '#/market/search' + (has ? '/' + encodeURIComponent(q) : ''));
  };
  inp.addEventListener('input', update);
  /* Enter で検索を終えてキーボードを閉じる(日本語の変換を確定する Enter では閉じない) */
  inp.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') inp.blur();
  });
  /* 選択中の「銘柄検索」タブを押しても、入力を消して開き直さない */
  root.querySelector('.toptabs a.on')?.addEventListener('click', e => e.preventDefault());
  clr.addEventListener('click', () => { inp.value = ''; update(); inp.focus(); });
  res.addEventListener('click', e => {
    const k = e.target.closest('[data-kw]');
    if (k) { inp.value = k.dataset.kw; update(); }
  });
}

/* ---- ランキング ---- */
/* 値上がり率は data.js の RANKING。ほかの種類はこの画面だけの見本 */
const RANK_MORE = {
  '値下がり率': [
    { code: '7011', name: '三菱重工業', market: '東証プライム', price: '2,040.5', chg: '-245(-10.72%)' },
    { code: '6857', name: 'アドバンテスト', market: '東証プライム', price: '8,712', chg: '-905(-9.41%)' },
    { code: '4592', name: 'サンバイオ', market: '東証グロース', price: '1,021', chg: '-96(-8.59%)' },
    { code: '3687', name: 'フィックスターズ', market: '東証プライム', price: '1,566', chg: '-138(-8.10%)' },
    { code: '6146', name: 'ディスコ', market: '東証プライム', price: '38,950', chg: '-3,060(-7.28%)' },
    { code: '7012', name: '川崎重工業', market: '東証プライム', price: '6,640', chg: '-480(-6.74%)' },
    { code: '5016', name: 'ＪＸ金属', market: '東証プライム', price: '843.2', chg: '-54.8(-6.10%)' },
    { code: '6723', name: 'ルネサスエレクトロニクス', market: '東証プライム', price: '1,958.5', chg: '-112(-5.41%)' },
  ],
  '売買代金': [
    { code: '8035', name: '東京エレクトロン', market: '東証プライム', price: '24,880', chg: '+1,820(+7.89%)', sub: '3,842億円' },
    { code: '9984', name: 'ソフトバンクグループ', market: '東証プライム', price: '9,180', chg: '+858(+10.31%)', sub: '3,105億円' },
    { code: '6857', name: 'アドバンテスト', market: '東証プライム', price: '8,712', chg: '-905(-9.41%)', sub: '2,876億円' },
    { code: '7203', name: 'トヨタ自動車', market: '東証プライム', price: '2,684.0', chg: '-21.5(-0.79%)', sub: '1,524億円' },
    { code: '6920', name: 'レーザーテック', market: '東証プライム', price: '15,295', chg: '+1,265(+9.02%)', sub: '1,318億円' },
    { code: '8306', name: '三菱ＵＦＪフィナンシャル・グループ', market: '東証プライム', price: '1,872.5', chg: '+28.5(+1.55%)', sub: '1,206億円' },
    { code: '6758', name: 'ソニーグループ', market: '東証プライム', price: '3,012.0', chg: '+44.0(+1.48%)', sub: '1,047億円' },
    { code: '5803', name: 'フジクラ', market: '東証プライム', price: '6,321', chg: '+812(+14.74%)', sub: '986億円' },
  ],
  '出来高': [
    { code: '8306', name: '三菱ＵＦＪフィナンシャル・グループ', market: '東証プライム', price: '1,872.5', chg: '+28.5(+1.55%)', sub: '6,442万株' },
    { code: '9432', name: '日本電信電話', market: '東証プライム', price: '151.8', chg: '-0.4(-0.26%)', sub: '5,918万株' },
    { code: '4385', name: 'メルカリ', market: '東証プライム', price: '2,158.5', chg: '+400(+22.75%)', sub: '3,388万株' },
    { code: '9984', name: 'ソフトバンクグループ', market: '東証プライム', price: '9,180', chg: '+858(+10.31%)', sub: '3,271万株' },
    { code: '7203', name: 'トヨタ自動車', market: '東証プライム', price: '2,684.0', chg: '-21.5(-0.79%)', sub: '2,845万株' },
    { code: '8411', name: 'みずほフィナンシャルグループ', market: '東証プライム', price: '3,412', chg: '+46(+1.37%)', sub: '1,904万株' },
    { code: '1234', name: 'ABC証券グループ本社', market: '東証プライム', price: '1,110.5', chg: '+7.5(+0.67%)', sub: '1,215万株' },
    { code: '3912', name: 'モバイルファクトリー', market: '東証スタンダード', price: '1,245', chg: '+300(+31.75%)', sub: '1,182万株' },
  ],
};
const rankRows = kind => RANK_MORE[kind] || RANKING.rows;
const rankBody = n => {
  const kind = RANKING.kinds[n];
  return `
  <div class="mk-chips" role="tablist">${RANKING.kinds.map((k, i) =>
    `<a href="#/market/ranking/${i}" role="tab" class="${i === n ? 'on' : ''}"${i === n ? ' aria-selected="true"' : ''}>${esc(k)}</a>`).join('')}</div>
  <div class="mk-bar">
    <button class="mk-sel" data-toast="市場を切り替えます(見本)">東証全体${icon('chevd')}</button>
    <span class="mk-asof num">${TIME} 現在</span>
  </div>
  <ol class="mk-rows mk-rank">${rankRows(kind).map((x, i) => stockRow(x, i + 1, kind)).join('')}</ol>`;
};

/* ---- 為替 ---- */
function fxCard(x) {
  return `<li class="gcard ${x.tone} mk-card mk-fcard" data-toast="${esc(x.pair)}のチャートを開きます(見本)">
    <b class="nm">${esc(x.pair)}</b><span class="tm num">${x.chg}</span>
    <span class="sp">${spark(x.s, { w: 84, h: 34, color: LINE[x.tone], span: .62, width: 1.3, pad: 2 })}</span>
    <span class="bd"><i>売</i><b class="num">${x.bid}</b></span>
    <span class="ak"><i>買</i><b class="num">${x.ask}</b></span>
  </li>`;
}
const fxBody = () => `
  <div class="mk-bar"><span class="mk-asof num">${TIME} 現在</span><span class="mk-unit">売(BID)／買(ASK)</span></div>
  <ul class="mk-list mk-flist">${FX.map(fxCard).join('')}</ul>
  <p class="mk-note">※表示しているレートは見本です。実際のお取引のレートとは異なります。</p>`;

/* ---- ニュース ---- */
const NEWS_KINDS = ['すべて', ...new Set(NEWS.map(x => x.src))];
/* 見出しを語のまとまりで折り返す。Chrome などは CSS の word-break:auto-phrase に任せる。
   それが使えないブラウザ(Safari など)では、語の切れ目に <wbr> を入れ、keep-all でそこだけで折る
   (かなだけの語・1文字の語・数字の続き・カタカナどうしは前にくっつける) */
const SEG = !globalThis.CSS?.supports?.('word-break', 'auto-phrase') && globalThis.Intl?.Segmenter
  ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
function phrase(s) {
  if (!SEG) return esc(s);
  let out = '', solo = false, kata = false;
  for (const { segment: g, isWordLike } of SEG.segment(s)) {
    const kana = /^[ぁ-ゖー]+$/.test(g), k = /^[ァ-ヺー]+$/.test(g);
    const join = !out || !isWordLike || kana || g.length === 1 || solo || (kata && k) || /[0-9A-Za-z.,%=]$/.test(out);
    out += (join ? '' : '<wbr>') + esc(g);
    if (isWordLike) { solo = !kana && g.length === 1; kata = k; }
  }
  return out;
}
const newsItem = x => `<li data-src="${esc(x.src)}"><a class="mk-nitem" href="#" data-toast="ニュースの本文を表示します(見本)">
    <span class="hd"><span class="tm num">${x.time}</span><span class="pill gray">${esc(x.src)}</span></span>
    <b class="tt${SEG ? ' wbr' : ''}">${phrase(x.title)}</b>${icon('chevr')}
  </a></li>`;
const newsBody = () => `
  <div class="mk-chips" role="tablist">${NEWS_KINDS.map((k, i) =>
    `<button role="tab" data-kind="${esc(k)}" class="${i ? '' : 'on'}"${i ? '' : ' aria-selected="true"'}>${esc(k)}</button>`).join('')}</div>
  <ul class="mk-nlist">${NEWS.map(newsItem).join('')}</ul>
  <p class="mk-none" hidden>この分類のニュースはありません。</p>`;

/* 札で分類を選ぶと、その分類のニュースだけを残す */
function mountNews(root) {
  const bar = root.querySelector('.mk-chips');
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-kind]'); if (!b) return;
    bar.querySelectorAll('[data-kind]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    revealChip(bar);
    const k = b.dataset.kind;
    let n = 0;
    root.querySelectorAll('.mk-nlist > li').forEach(li => { const show = k === 'すべて' || li.dataset.src === k; li.hidden = !show; n += show; });
    root.querySelector('.mk-nlist + .mk-none').hidden = n > 0;
  });
}

/* ---- コンテンツ ---- */
/* 「株chat」の案内(銘柄・最新の株価材料・AI・チャット は赤) */
const KABU_TALK = `<a class="mk-ban" href="#" data-toast="株chatを開きます(見本)">
    <img class="kt" src="src/img/market_kabutalk.svg" alt="株chat" width="44" height="43">
    <p><em>話題の銘柄</em>や<em>最新の株価材料</em>を<em>AI</em>が<br><em>チャット</em>でお答えします！</p>
  </a>`;
const video = v => `<li><a class="mk-vd" href="#" data-toast="動画を再生します(見本)">
    <span class="th"><img src="src/img/market_thumb_${esc(v.thumb)}.svg" alt="" width="160" height="90" loading="lazy"><span class="len num">${v.len}</span></span>
    <span class="tx"><b class="tt">${esc(v.title)}</b><span class="dt num">${icon('clock')}${v.date} 更新</span></span>
  </a></li>`;
const contentsBody = () => `
  <h2 class="mk-h2">サポートコンテンツ</h2>
  ${KABU_TALK}
  <div class="mk-h2 mk-vh"><h2>マーケット動画</h2><a class="info" href="#" data-toast="マーケット動画はABC証券が配信する投資情報です(見本)">${icon('info')}本コンテンツについて</a></div>
  <div class="mk-chips mk-vtabs" role="tablist">${VIDEO_TABS.map((t, i) =>
    `<button role="tab" data-vt="${esc(t)}" class="${i ? '' : 'on'}"${i ? '' : ' aria-selected="true"'}>${esc(t)}</button>`).join('')}</div>
  <ul class="mk-videos">${VIDEOS.map(video).join('')}</ul>`;

/* 動画の札を押したら選択を切り替える(一覧は見本なので同じまま) */
function mountContents(root) {
  const bar = root.querySelector('.mk-vtabs');
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-vt]'); if (!b || b.classList.contains('on')) return;
    bar.querySelectorAll('[data-vt]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    revealChip(bar);
    toast(`「${b.dataset.vt}」の動画を表示します(見本)`);
  });
}

/* 横にずらせる札の並びで、選んだ札が端に隠れていたら見える所までずらす(両端に 17px の余白を残す) */
function revealChip(bar) {
  const on = bar.querySelector('.on'); if (!on) return;
  const right = on.offsetLeft + on.offsetWidth + 17 - bar.clientWidth, left = on.offsetLeft - 17;
  if (right > bar.scrollLeft) bar.scrollLeft = right;
  else if (left < bar.scrollLeft) bar.scrollLeft = Math.max(0, left);
}

/* 札の並びは、PC のマウスの縦のホイールでも横にずらせるようにする(検索のキーワードは描き直されるので、画面全体で受ける) */
function wheelX(root) {
  root.addEventListener('wheel', e => {
    const bar = e.target.closest('.mk-chips, .mk-kw');
    if (!bar || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const x = bar.scrollLeft;
    bar.scrollLeft += e.deltaY;
    if (bar.scrollLeft !== x) e.preventDefault();   // 端まで来ていたら、ふつうに縦にずらす
  }, { passive: false });
}

/* ---- 画面 ---- */
/* ランキングの種類の番号(範囲の外や数でないときは、いちばん近い種類) */
const rankNo = s => Math.min(Math.max(0, parseInt(s, 10) || 0), RANKING.kinds.length - 1);
const BODY = {
  watchlist: () => watchBody(),
  index: () => `<ul class="mk-list">${INDICES.map(idxCard).join('')}</ul>`,
  search: sub => searchBody(sub[1] || ''),
  ranking: sub => rankBody(rankNo(sub[1])),
  fx: () => fxBody(),
  news: () => newsBody(),
  contents: () => contentsBody(),
};
/* ランキング：選んだ種類の札が見えるように横にずらす。範囲の外の番号で開いたら、URL を正しい番号に直す */
function mountRanking(root, sub) {
  const n = rankNo(sub[1]);
  if (sub[1] !== undefined && sub[1] !== String(n)) history.replaceState(null, '', '#/market/ranking/' + n);
  revealChip(root.querySelector('.mk-chips'));
}
const MOUNT = { search: mountSearch, ranking: mountRanking, news: mountNews, contents: mountContents };

export function render(sub) {
  const tab = sub[0] || 'index';
  if (!BODY[tab]) return null;
  return {
    key: 'market/' + tab + (tab === 'ranking' ? '/' + rankNo(sub[1]) : ''),
    html: `<section class="scr mk">
      <div class="scr-head">${toptabs(TABS, tab)}</div>
      <div class="scr-body mk-body mk-${tab}">${BODY[tab](sub)}</div>
      ${tabbar('market')}
    </section>`,
    mount: root => {
      revealTab(root);
      const scr = root.querySelector('.mk');
      MOUNT[tab]?.(scr, sub);
      wheelX(scr);
    },
  };
}
