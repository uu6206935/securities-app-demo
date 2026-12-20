/* assets.js — 資産一覧(下のタブ「資産情報」)
   #/assets        資産一覧: 資産総額・評価損益・絞り込み/並び替え・資産ごとの赤/青の帯カード・資産の内訳
   #/assets/<id>   その資産の詳しい中身を下からシートで出す(後ろの一覧はそのまま見える)
   絞り込み・並び替えは URL を変えず、この画面の変数で覚える(ほかの画面へ行って戻っても、そのまま残る) */
import { tabbar, icon, fmt, signed, esc, openSheet, goBack } from '../ui.js';
import { ASSETS, DETAIL } from '../data.js';

/* ---- この画面だけの状態 ---- */
const KINDS = ['国内株式', '外国株式', '国内債券', '外国債券', '投資信託'];   // 「標準」の並びもこの順(参考画像と同じ)
const ACCTS = [['特定', '特定口座'], ['NISA', 'NISA口座']];                 // 口座区分(data.js の acctType)
const SORTS = [
  ['std', '標準'], ['value', '評価額の多い順'], ['value-asc', '評価額の少ない順'],
  ['pl', '評価損益の多い順'], ['pl-asc', '評価損益の少ない順'], ['pct', '損益率の高い順'], ['pct-asc', '損益率の低い順'],
];
const SORT_FN = {
  value: (a, b) => b.value - a.value, 'value-asc': (a, b) => a.value - b.value,
  pl: (a, b) => b.pl - a.pl, 'pl-asc': (a, b) => a.pl - b.pl,
  pct: (a, b) => b.plPct - a.plPct, 'pct-asc': (a, b) => a.plPct - b.plPct,
};
let kind = '';          // 絞り込み: 資産の種類('' はすべて)
let acct = '';          // 絞り込み: 口座区分('' はすべて)
let sortBy = 'std';     // 並び替え
let mixBy = 'kind';     // 資産の内訳の分け方('kind' = 種類別、'acct' = 口座別)
/* 一覧のカードを押して開こうとしている資産の URL(開いたら、その履歴に「一覧から来た」と書き込む) */
let openingHash = '';

/* 評価損益の右上がり矢印(参考画像は先が塗りつぶしの三角) */
const TREND = '<svg class="as-trend" width="34" height="28" viewBox="0 0 34 28" aria-hidden="true">'
  + '<polyline points="3,25.1 14.5,14 18.7,17.4 28.6,7.4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="miter"/>'
  + '<polygon points="25.2,5 32.6,2.6 30.4,10.2" fill="currentColor"/></svg>';
/* チェックの印(この画面だけで使う) */
const CHECK = '<svg class="ic as-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* 金額の数字と単位を分ける('1,103円' → ['1,103', '円']) */
function split(s) {
  const m = String(s).match(/^([-+]?[\d,.]+)\s*(.*)$/);
  return m ? [m[1], m[2]] : [String(s), ''];
}
const plText = (v, pct, sp = '') => `${signed(v)}円${sp}(${signed(pct, 2)}%)`;
const tone = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const sum = (list, k) => list.reduce((s, x) => s + x[k], 0);

/* ---- 一覧 ---- */
const match = (x, k, a) => (!k || x.kind === k) && (!a || x.acctType === a);
const count = (k, a) => ASSETS.items.filter(x => match(x, k, a)).length;
function items() {
  const list = ASSETS.items.filter(x => match(x, kind, acct));
  /* 標準は資産の種類の順。同じ種類の中や、値が同じものは data.js の順(sort は順番を崩さない) */
  return list.sort(SORT_FN[sortBy] || ((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)));
}

/* 赤(評価益)/青(評価損)の帯カード1枚 */
function card(x) {
  const [pn, pu] = split(x.price);
  /* 単価の単位: 円以外(米ドルなど)は少し離す。国内株式の「円」だけ参考画像どおり少し浮かせる */
  const uc = pu === '円' ? (x.kind === '国内株式' ? ' class="sup"' : '') : ' class="w"';
  return `<li><a class="gcard ${x.tone === 'blue' ? 'blue' : 'red'} as-card${x.code ? '' : ' nocode'}" href="#/assets/${encodeURIComponent(x.id)}" data-open>
    <div class="r1"><span class="pill">${esc(x.kind)}</span>${x.code ? `<span class="cd num">${esc(x.code)}</span>` : ''}
      ${x.acctType === 'NISA' ? '<span class="pill ns">NISA</span>' : ''}
      <span class="pill bk">${esc(x.broker)}</span>${x.main ? '<span class="pill mn" aria-label="主口座">主</span>' : ''}</div>
    <div class="r2"><b class="nm">${esc(x.name)}</b><span class="qt num">${esc(x.qty)}</span></div>
    <div class="r3"><span class="pr num">${esc(pn)}${pu ? `<small${uc}>${esc(pu)}</small>` : ''}</span>
      <b class="vl num">${fmt(x.value)}<small>円</small></b></div>
    <div class="r4 num">${plText(x.pl, x.plPct)}</div>
  </a></li>`;
}

const acctName = a => (ACCTS.find(x => x[0] === a) || [, ''])[1];
const filtered = () => !!(kind || acct);
/* 絞り込みのボタン。条件を選んでいるときは、その数を赤い丸で添える。
   条件の名前までボタンに入れると、並び替えのボタンが横に押し出されて見えなくなるため、名前は一覧の上の札で見せる */
function filterLabel() {
  const parts = [kind, acctName(acct)].filter(Boolean);
  return parts.length
    ? `絞り込み<span class="as-badge num" aria-hidden="true">${parts.length}</span><span class="sr">(${esc(parts.join('・'))})</span>`
    : '絞り込み';
}
const sortLabel = () => `並び替え(${SORTS.find(s => s[0] === sortBy)[1]})`;

/* 絞り込んでいるときだけ、一覧の上に条件の札と、当てはまる件数・評価額と評価損益の合計を出す。
   札の × で、その条件だけを外せる。当てはまるものがないときは、下の「条件をクリア」のボタンがあるので、件数と札だけ */
function resultHtml(list) {
  if (!filtered()) return '';
  const conds = [kind && ['k', kind], acct && ['a', acctName(acct)]].filter(Boolean)
    .map(([g, l]) => `<li><button type="button" class="as-cond" data-drop="${g}" aria-label="${esc(l)}の条件を外す">${esc(l)}${icon('close')}</button></li>`).join('');
  const hd = `<p class="as-res-hd"><span>該当する資産 <b class="num">${list.length}</b>件</span>${list.length ? '<button type="button" class="as-clear" data-clear>条件をクリア</button>' : ''}</p>
    <ul class="as-conds" aria-label="絞り込みの条件">${conds}</ul>`;
  if (!list.length) return `<div class="as-res none">${hd}</div>`;
  const v = sum(list, 'value'), pl = sum(list, 'pl');
  return `<div class="as-res">${hd}
    <dl class="as-res-sum">
      <div><dt>評価額の合計</dt><dd class="num">${fmt(v)}<small>円</small></dd></div>
      <div><dt>評価損益の合計</dt><dd class="num ${tone(pl)}">${plText(pl, pl / (v - pl) * 100)}</dd></div>
    </dl>
  </div>`;
}

/* 当てはまる資産がないとき。NISA口座で債券を選んだときは、そもそも持てないことを添える */
function emptyHtml() {
  const why = acct === 'NISA' && kind.endsWith('債券')
    ? '債券は、NISA口座では購入・保有できません。'
    : '絞り込みの条件を変えて、もう一度お試しください。';
  return `<li class="as-empty">
    <span class="as-empty-ic">${icon('wallet')}</span>
    <p class="t">条件に合う資産はありません</p>
    <p class="s">${why}</p>
    <button type="button" class="btn btn-white" data-clear>条件をクリア</button>
  </li>`;
}

/* 資産の内訳(種類別・口座別の評価額と割合)。行を押すと、その種類・口座区分で絞り込む。絞り込んでいる間は出さない
   g: 押したときに絞り込む条件(k = 資産の種類、a = 口座区分) */
const MIX = {
  kind: { label: '種類別', g: 'k', keys: KINDS, of: x => x.kind, name: k => k,
    color: { 国内株式: '#d9475f', 外国株式: '#ef9b45', 国内債券: '#3b78d6', 外国債券: '#8fbaf0', 投資信託: '#46ae92' } },
  acct: { label: '口座別', g: 'a', keys: ACCTS.map(a => a[0]), of: x => x.acctType, name: acctName,
    color: { 特定: '#5d86d4', NISA: '#e0788a' } },
};
function mixHtml() {
  if (filtered()) return '';
  const m = MIX[mixBy];
  const total = sum(ASSETS.items, 'value');
  const rows = m.keys.map(k => {
    const xs = ASSETS.items.filter(x => m.of(x) === k);
    return { k, l: m.name(k), n: xs.length, v: sum(xs, 'value') };
  }).filter(r => r.n);
  const seg = Object.entries(MIX).map(([id, x]) =>
    `<button type="button" role="radio" data-mix="${id}" aria-checked="${id === mixBy}"${id === mixBy ? ' class="on"' : ''}>${x.label}</button>`).join('');
  return `<section class="as-mix" aria-labelledby="as-mix-h">
    <div class="as-mix-hd"><h2 id="as-mix-h">資産の内訳<small class="num">${ASSETS.items.length}件</small></h2>
      <div class="as-seg" role="radiogroup" aria-label="内訳の分け方">${seg}</div></div>
    <div class="as-mix-bar" aria-hidden="true">${rows.map(r => `<i style="flex:${r.v} 0 0;background:${m.color[r.k]}"></i>`).join('')}</div>
    <ul class="as-mix-list">${rows.map(r => `<li><button type="button" data-pick="${m.g}" data-v="${esc(r.k)}" aria-label="${esc(r.l)}で絞り込む">
      <i style="background:${m.color[r.k]}"></i><span class="k">${esc(r.l)}<small class="num">${r.n}件</small></span>
      <span class="v num">${fmt(r.v)}<small>円</small></span><span class="p num">${(r.v / total * 100).toFixed(1)}%</span>${icon('chevr')}</button></li>`).join('')}</ul>
  </section>`;
}

/* 絞り込み・並び替えで変わる所(件数・一覧・内訳) */
function dynHtml() {
  const list = items();
  return `${resultHtml(list)}<ul class="as-list">${list.length ? list.map(card).join('') : emptyHtml()}</ul>${mixHtml()}`;
}

function page() {
  const a = ASSETS;
  return `<div class="scr-head as-head"><h1 class="scr-title">資産一覧</h1></div>
    <div class="scr-body as-body">
      <div class="as-sum">
        <div class="as-sum-hd"><h2>資産総額</h2>
          <button type="button" class="info as-about" data-about>${icon('info')}資産一覧とは</button></div>
        <div class="as-sum-l up">${TREND}<span>評価損益</span></div>
        <p class="as-total num"><b>${fmt(a.total)}</b><small>円</small></p>
        <p class="as-pl up num">${plText(a.pl, a.plPct, ' ')}</p>
      </div>
      <div class="as-tools">
        <button type="button" class="btn-sm as-tool${filtered() ? ' on' : ''}" data-menu="filter" aria-haspopup="dialog">${filterLabel()}</button>
        <button type="button" class="btn-sm as-tool${sortBy !== 'std' ? ' on' : ''}" data-menu="sort" aria-haspopup="dialog">${sortLabel()}${icon('chevd')}</button>
      </div>
      <div class="as-dyn" aria-live="polite">${dynHtml()}</div>
      <div class="as-note">
        <ul>
          <li>評価額・評価損益は、前営業日の終値(投資信託は基準価額、債券は参考単価)で計算しています。株式は、資産を押すと現在の株価で計算した評価金額を確認できます。</li>
          <li>外貨建ての資産は、前営業日の為替レートで円に換算しています。</li>
          <li>D-Portに連携している大和証券の口座の資産を表示しています。</li>
        </ul>
        <a class="as-acct" href="#/account">連携サービスを確認する${icon('chevr')}</a>
      </div>
    </div>`;
}

/* ---- 詳しい中身(下から出るシート) ---- */
/* 参考画像の 8601 の折れ線を写したもの(data.js の chart より細かい)。[折れ線の箱の中の x, 値] */
const REF_LINE = {
  '8601': { base: 1086.6, chart: [[13, 1082], [32.5, 1099.8], [40.5, 1096.3], [50, 1098], [62, 1104.5], [68.5, 1101.4], [76.5, 1104.8],
    [84, 1101.5], [92.5, 1105], [101, 1101.4], [110, 1099.8], [119, 1098.6], [125, 1098.1], [133.5, 1098.1]] },
};

/* DETAIL にない資産(あとから足したものなど)は、一覧の値から同じ形の中身を作る(同じ id なら毎回同じ折れ線) */
function seeded(id) {
  let s = [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) || 1;
  return () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
}
function makeDetail(x) {
  const [pn, pu] = split(x.price);
  const dec = (pn.split('.')[1] || '').length;
  const now = Number(pn.replace(/,/g, ''));
  const up = x.tone !== 'blue';
  const chgPct = (up ? 1 : -1) * (Math.round((Math.abs(x.plPct) % 1.4 + .12) * 100) / 100);
  const chg = now * chgPct / 100;
  const rnd = seeded(x.id);
  const chart = [0];
  for (let i = 1; i < 13; i++) chart.push(chart[i - 1] + (rnd() - (up ? .32 : .68)) * 4);
  const cost = now / (1 + x.plPct / 100);
  const stock = x.kind.endsWith('株式');
  const qty = stock ? ['保有数', x.qty, '株'] : x.kind === '投資信託' ? ['保有口数', x.qty, '口'] : ['額面', x.qty, '円'];
  return {
    kind: x.kind, code: x.code, name: x.name, broker: x.broker, acct: x.main ? '主口座' : '',
    date: '2/29 00:00', now: fmt(now, dec), unit: pu || '円', chg, chgPct, dec, chart, base: 0,
    rows: [qty, ['取得単価', fmt(cost, Math.max(2, dec)), pu || '円'], ['取得金額', fmt(x.value - x.pl), '円'], ['評価金額', fmt(x.value), '円']],
    /* マーケット情報へ: 株式はその銘柄詳細、債券は金利のニュースが読めるニュースのタブ、投資信託は指標・指数 */
    pl: x.pl, plPct: x.plPct,
    link: stock && x.code ? '#/stock/' + encodeURIComponent(x.code) : x.kind.endsWith('債券') ? '#/market/news' : '#/market/index',
  };
}
function detailOf(id) {
  const d = Object.hasOwn(DETAIL, id) ? DETAIL[id] : null;
  const x = ASSETS.items.find(i => String(i.id) === id);
  const r = d ? fromDetail(id, d) : x ? makeDetail(x) : null;
  if (r) r.nisa = x?.acctType === 'NISA';   // NISA口座の資産は、一覧のカードと同じく札を付ける
  return r;
}
/* data.js の DETAIL から、シートに出す形を作る。前日比の小数のけたは、書いてなければ chg の書き方から決める */
function fromDetail(id, d) {
  const lo = Math.min(...d.chart), hi = Math.max(...d.chart);
  const dec = (String(d.chg).split('.')[1] || '').length;
  /* 点線: 当日の値動きは前日の値(base。書いてなければ折れ線の幅から決める)、過去1か月の推移は1か月前の値 */
  const base = d.span === 'month' ? d.chart[0] : d.chg >= 0 ? lo + (hi - lo) * .2 : lo + (hi - lo) * .8;
  return { unit: '円', dec, base, ...d, ...REF_LINE[id], now: String(d.now) };
}

/* 値の折れ線(箱の左側)。点線は比べる値(当日なら前日の値、1か月なら1か月前の値)
   当日の値動き(株式)は、場中なので横幅の途中までで終わる。取引が終わった株式(full)と過去1か月(month)は横幅いっぱいまで。
   1か月のときは、下に期間の札を置くので少し低く描く。
   pts は値の配列(等間隔に並べる)か、[x, 値] の配列。右の値段の文字にかからないよう、mount で fitChart が幅を合わせる */
function chart(pts, base, color, { month = false, full = month } = {}) {
  const W = 228, H = 58, X0 = month ? 4 : 13, X1 = 133.5, T = 4.3, B = month ? 45 : 54;
  const xy = pts.map((p, i) => (Array.isArray(p) ? p : [X0 + i * (X1 - X0) / Math.max(1, pts.length - 1), p]));
  const vs = xy.map(p => p[1]);
  const lo = Math.min(...vs, base), hi = Math.max(...vs, base);
  const sy = (B - T) / ((hi - lo) || 1);
  const Y = v => (T + (hi - v) * sy).toFixed(1);
  const d = xy.map(([x, v]) => `${x.toFixed(1)},${Y(v)}`).join(' ');
  return `<svg class="as-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"${full ? ' data-full' : ''}>
    <line x1="2" x2="${W}" y1="${Y(base)}" y2="${Y(base)}" stroke="${color}" stroke-width="1" stroke-dasharray="2.4 1.3" opacity=".85"/>
    <polyline points="${d}" data-pts="${d}" fill="none" stroke="${color}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/* 折れ線と点線を、右の値段・前日比の文字の手前で止める(文字が長いときや狭い画面・広い画面のため)。
   点線は文字の 4.5px 手前まで(広い画面では、参考画像と同じく文字の手前まで伸ばす)。
   場中の折れ線は、1日のうちの進み具合が変わらないよう点線と同じ割合で伸び縮みさせ(入らないときは入るまで縮める)、
   横幅いっぱいの折れ線は点線の端近くまで伸ばす */
function fitChart(box) {
  const svg = box.querySelector('.as-chart'), pv = box.querySelector('.pv');
  if (!svg || !pv) return;
  const W = 228, line = svg.querySelector('line'), pl = svg.querySelector('polyline');
  const lim = Math.round(Math.max(40, pv.getBoundingClientRect().left - svg.getBoundingClientRect().left - 4.5) * 2) / 2;
  svg.setAttribute('width', lim);
  svg.setAttribute('viewBox', `0 0 ${lim} 58`);
  line.setAttribute('x2', lim);
  const pts = pl.dataset.pts.split(' ').map(p => p.split(',').map(Number));
  const end = Math.max(...pts.map(p => p[0])), full = svg.hasAttribute('data-full');
  const room = full ? lim - 3 : lim - 10;
  const k = full ? room / end : Math.min(Math.max(1, lim / W), room / end);
  pl.setAttribute('points', pts.map(([x, y]) => `${(x * k).toFixed(1)},${y}`).join(' '));
}

/* 種類ごとの情報(債券の利率・ファンドの資産配分など)。data.js の info は [見出し, 表] が1つか、その並び */
const infoSecs = info => (!info ? [] : Array.isArray(info[0]) ? info : [info]);
/* 行に行き先がある表(ファンドの組入銘柄など)は、押してその画面へ移れる一覧にする。ほかは名前と値の表 */
function infoHtml([title, rows]) {
  const h = `<h3 class="as-sh-rt as-sh-ih">${esc(title)}</h3>`;
  if (rows.some(r => r[2])) {
    return `${h}<ul class="as-sh-lks">${rows.map(([k, v, href]) => `<li>${href
      ? `<a href="${esc(href)}"><span class="k">${esc(k)}</span><span class="v num">${esc(v)}</span>${icon('chevr')}</a>`
      : `<div><span class="k">${esc(k)}</span><span class="v num">${esc(v)}</span></div>`}</li>`).join('')}</ul>`;
  }
  return `${h}<dl class="as-sh-rows as-sh-info">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
}

/* 単位(円・株・米ドルなど)。円以外の長い単位は、一覧のカードと同じく数字から少し離す */
const unit = (u, small) => {
  const w = u.length > 1 ? ' class="w"' : '';
  return small ? `<small${w}>${esc(u)}</small>` : (w ? `<span${w}>${esc(u)}</span>` : esc(u));
};
function sheet(d) {
  const t = tone(d.chg);
  const color = d.chg < 0 ? '#1d5fc9' : 'var(--up)';   // 折れ線は前日比の文字と同じ色にそろえる(参考画像も線と文字がほぼ同じ色)
  const stock = d.kind.endsWith('株式');
  const head = d.head || (stock ? '現在の株価' : d.kind === '投資信託' ? '基準価額' : '参考単価');
  const month = d.span === 'month';
  const rows = d.rows.map(([k, v, u]) => `<div><dt>${esc(k)}</dt><dd class="num">${esc(v)}${unit(u, true)}</dd></div>`).join('');
  const rt = d.rtLabel || 'リアルタイム評価金額';
  const info = infoSecs(d.info).map(infoHtml).join('');
  return `<div class="sheet-dim as-dim" data-close></div>
    <div class="sheet as-sheet" role="dialog" aria-modal="true" aria-labelledby="as-sh-name" tabindex="-1">
      <div class="sheet-grip" data-close aria-hidden="true"></div>
      <div class="as-sh-body">
        <div class="as-sh-tags"><span class="pill gray">${esc(d.kind)}</span>${d.code ? `<span class="cd num">${esc(d.code)}</span>` : ''}${d.nisa ? '<span class="pill gray ns">NISA</span>' : ''}
          <span class="pill gray bk">${esc(d.broker)}</span>${d.acct ? `<span class="pill gray">${esc(d.acct)}</span>` : ''}</div>
        <h2 class="as-sh-name" id="as-sh-name">${esc(d.name)}</h2>
        <div class="as-sh-links">
          <button type="button" class="as-ext" data-ext="オンライントレード">オンライントレード${icon('ext')}</button>
          <button type="button" class="as-ext" data-ext="DAIWA LIFEPLAN">DAIWA LIFEPLAN${icon('ext')}</button>
        </div>
        <div class="as-sh-hd"><h3>${esc(head)}</h3><span class="tm num">${esc(d.date)}</span></div>
        <div class="as-sh-price">
          ${chart(d.chart, d.base, color, { month, full: month || !!d.closed })}${month ? '<span class="as-span">過去1か月</span>' : ''}
          <p class="pv num"><b>${esc(d.now)}${unit(d.unit)}</b><span class="${t}">${signed(d.chg, d.dec)}(${signed(d.chgPct, 2)}%)</span></p>
        </div>
        <h3 class="as-sh-rt">${esc(rt)}<button type="button" class="as-rt-info" aria-label="${esc(rt)}について" data-toast="${esc(d.rtNote || '現在の株価をもとに計算した評価金額です')}">${icon('info')}</button></h3>
        <dl class="as-sh-rows">${rows}
          <div><dt>評価損益</dt><dd class="num ${tone(d.pl)}">${fmt(d.pl)}<small>円</small> (${signed(d.plPct, 2)}%)</dd></div>
        </dl>
        ${info}
        <div class="as-sh-btns">
          <button type="button" class="btn btn-white" data-close>閉じる</button>
          <a class="btn btn-red" href="${esc(d.link || '#/market/index')}">マーケット情報へ</a>
        </div>
      </div>
    </div>`;
}

/* ---- 絞り込み・並び替え・説明のシート(ui.js の openSheet。URL は変えない) ---- */
/* 一覧・件数・ボタンの文言を、いまの条件で作り直して、いちばん上から見せる */
function refresh(scr) {
  scr.querySelector('.as-dyn').innerHTML = dynHtml();
  const fb = scr.querySelector('[data-menu="filter"]'), sb = scr.querySelector('[data-menu="sort"]');
  fb.innerHTML = filterLabel(); fb.classList.toggle('on', filtered());
  sb.innerHTML = sortLabel() + icon('chevd'); sb.classList.toggle('on', sortBy !== 'std');
  scr.querySelector('.as-body').scrollTop = 0;
  /* 押したもの(条件の札・内訳の行など)が作り直しで消えたときは、絞り込みのボタンに注目を移す(キーボードで続けて操作できるように) */
  const f = document.activeElement;
  if (!f || f === document.body || !f.isConnected) fb.focus({ preventScroll: true });
}

/* 絞り込み: 資産の種類と口座区分を選んで「絞り込む」で決める。札の数字は、もう片方の条件と合わせたときの件数 */
function openFilter(scr) {
  let k = kind, a = acct;
  const chip = (g, v, l) => `<button type="button" role="radio" class="as-chip" data-g="${g}" data-v="${esc(v)}">${esc(l)}<span class="n num"></span></button>`;
  const sheet = openSheet({
    cls: 'as-pick as-flt', labelledby: 'as-flt-t',
    html: `<h2 class="as-pick-hd" id="as-flt-t">絞り込み</h2>
      <div class="as-pick-body">
        <h3 class="as-flt-h" id="as-flt-k">資産の種類</h3>
        <div class="as-chips" role="radiogroup" aria-labelledby="as-flt-k">${[['', 'すべて'], ...KINDS.map(x => [x, x])].map(([v, l]) => chip('k', v, l)).join('')}</div>
        <h3 class="as-flt-h" id="as-flt-a">口座区分</h3>
        <div class="as-chips" role="radiogroup" aria-labelledby="as-flt-a">${[['', 'すべて'], ...ACCTS].map(([v, l]) => chip('a', v, l)).join('')}</div>
      </div>
      <div class="as-pick-ft two">
        <button type="button" class="btn btn-white" data-reset>条件をクリア</button>
        <button type="button" class="btn btn-red" data-apply></button>
      </div>`,
  });
  const el = sheet.el;
  const update = () => {
    el.querySelectorAll('.as-chip').forEach(b => {
      const v = b.dataset.v, on = v === (b.dataset.g === 'k' ? k : a);
      const n = b.dataset.g === 'k' ? count(v, a) : count(k, v);
      b.classList.toggle('on', on); b.classList.toggle('zero', !n);
      b.setAttribute('aria-checked', on);
      b.querySelector('.n').textContent = n;
    });
    el.querySelector('[data-apply]').textContent = `絞り込む(${count(k, a)}件)`;
  };
  update();
  el.addEventListener('click', e => {
    const c = e.target.closest('.as-chip');
    if (c) { if (c.dataset.g === 'k') k = c.dataset.v; else a = c.dataset.v; update(); return; }
    if (e.target.closest('[data-reset]')) { k = ''; a = ''; update(); return; }
    if (e.target.closest('[data-apply]')) { kind = k; acct = a; refresh(scr); sheet.close('ok'); }
  });
}

/* 並び替え: 選んだらすぐに並べ替えて閉じる */
function openSort(scr) {
  const sheet = openSheet({
    cls: 'as-pick', labelledby: 'as-sort-t',
    html: `<h2 class="as-pick-hd" id="as-sort-t">並び替え</h2>
      <ul class="as-pick-list as-pick-body" role="radiogroup" aria-labelledby="as-sort-t">${SORTS.map(([v, l]) => `<li><button type="button" role="radio" data-sort="${v}" aria-checked="${v === sortBy}" class="${v === sortBy ? 'on' : ''}">
        <span>${esc(l)}</span>${v === sortBy ? CHECK : ''}</button></li>`).join('')}</ul>
      <div class="as-pick-ft"><button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>`,
  });
  sheet.el.addEventListener('click', e => {
    const b = e.target.closest('[data-sort]');
    if (!b) return;
    sortBy = b.dataset.sort; refresh(scr); sheet.close('ok');
  });
}

/* 「資産一覧とは」の説明 */
function openAbout() {
  openSheet({
    cls: 'as-pick as-about-sh', labelledby: 'as-about-t',
    html: `<h2 class="as-pick-hd" id="as-about-t">資産一覧とは</h2>
      <div class="as-pick-body as-about-body">
        <p>D-Portに連携している大和証券の口座で保有している資産を、種類ごとにまとめて確認できる画面です。</p>
        <dl>
          <div><dt>資産総額</dt><dd>保有しているすべての資産の評価額を合わせた金額です。</dd></div>
          <div><dt>評価損益</dt><dd>評価額から取得金額を差し引いた金額です。赤い帯は評価益、青い帯は評価損が出ている資産です。</dd></div>
          <div><dt>評価額の計算</dt><dd>前営業日の終値(投資信託は基準価額、債券は参考単価)をもとに計算しています。外貨建ての資産は、前営業日の為替レートで円に換算しています。</dd></div>
          <div><dt>資産の詳細</dt><dd>資産を押すと、保有数や取得単価などの詳しい内容を確認できます。株式は、今の株価で計算したリアルタイム評価金額を表示します。債券は利率・利払日・償還日を、投資信託は分配金・資産配分・組入銘柄なども確認できます。</dd></div>
          <div><dt>絞り込み・並び替え</dt><dd>資産の種類や口座区分(特定口座・NISA口座)で絞り込んだり、評価額・評価損益・損益率の順に並べ替えたりできます。一覧の下の「資産の内訳」の行を押しても、その種類・口座区分で絞り込めます。</dd></div>
        </dl>
      </div>
      <div class="as-pick-ft"><button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>`,
  });
}

function mount(root, canBack) {
  const scr = root.querySelector('.as');
  /* 一覧の中の操作はまとめて受け取る(絞り込み・並び替えで一覧を作り直しても効くように) */
  scr.querySelector('.as-body').addEventListener('click', e => {
    /* カードを普通に押したときだけ、どの資産を開くかを覚える(Ctrl/⌘/Shift+クリックで別タブに開くときは覚えない) */
    const a = e.target.closest('[data-open]');
    if (a && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) openingHash = a.getAttribute('href');
    const m = e.target.closest('[data-menu]');
    if (m) (m.dataset.menu === 'filter' ? openFilter : openSort)(scr);
    if (e.target.closest('[data-about]')) openAbout();
    if (e.target.closest('[data-clear]')) { kind = ''; acct = ''; refresh(scr); }
    /* 一覧の上の条件の札の × : その条件だけを外す */
    const dr = e.target.closest('[data-drop]');
    if (dr) { if (dr.dataset.drop === 'k') kind = ''; else acct = ''; refresh(scr); }
    /* 資産の内訳の行: その種類・口座区分だけに絞り込んで、いちばん上から見せる */
    const pk = e.target.closest('[data-pick]');
    if (pk) { kind = pk.dataset.pick === 'k' ? pk.dataset.v : ''; acct = pk.dataset.pick === 'a' ? pk.dataset.v : ''; refresh(scr); }
    /* 資産の内訳の分け方(種類別・口座別)。内訳だけを作り直し、縦の位置はそのまま */
    const mx = e.target.closest('[data-mix]');
    if (mx && mx.dataset.mix !== mixBy) {
      mixBy = mx.dataset.mix;
      scr.querySelector('.as-mix').outerHTML = mixHtml();
      scr.querySelector(`[data-mix="${mixBy}"]`).focus({ preventScroll: true });
    }
  });

  const sh = scr.querySelector('.as-sheet');
  if (!sh) return;
  /* 折れ線を値段の文字の手前で止める(画面の幅が変わったらやり直す) */
  const box = sh.querySelector('.as-sh-price');
  fitChart(box);
  const ro = new ResizeObserver(() => fitChart(box));
  ro.observe(box);
  /* 中身が長くて下のボタンの裏に隠れている間は、ボタンの上に細い線を出す */
  const body = sh.querySelector('.as-sh-body'), btns = sh.querySelector('.as-sh-btns');
  const edge = () => btns.classList.toggle('stuck', body.scrollHeight - body.clientHeight - body.scrollTop > 1);
  body.addEventListener('scroll', edge, { passive: true });
  edge();
  /* シートを出している間は、後ろの一覧・下のタブに触れないようにして、シートに注目を移す */
  const behind = [...scr.children].filter(n => n !== sh && !n.classList.contains('as-dim'));
  behind.forEach(n => { n.inert = true; });
  sh.focus({ preventScroll: true });

  /* 詳しい中身のシートを閉じる(下げてから元の画面へ。つまみを下へ引いたときは main.js が地を押したことにして、ここへ来る)
     一覧のカードから開いたときは一覧へ、銘柄詳細の「資産の詳細」やお知らせの「保有資産の詳細」から開いたときはその画面へ戻す
     (このアプリの中に戻れる履歴があれば戻る。ui.js の goBack と同じ決まり)。URL を直接開いたときだけ一覧へ置き換えて移る */
  const close = () => {
    if (sh.classList.contains('out')) return;
    sh.classList.add('out'); scr.querySelector('.as-dim').classList.add('out');
    setTimeout(() => { if (canBack) history.back(); else goBack('#/assets'); }, 200);
  };
  scr.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  const onKey = e => { if (e.key === 'Escape' && !e.isComposing && !document.querySelector('.sheet:not(.as-sheet)')) close(); };
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', () => { ro.disconnect(); document.removeEventListener('keydown', onKey); }, { once: true });
}

export function render(sub) {
  if (sub.length > 1) return null;
  const id = sub[0];
  const d = id ? detailOf(id) : null;
  if (id && !d) return null;
  /* 一覧のカードから開いたときは、その履歴に印を付ける。印は履歴に残るので、
     「進む」や別の画面からの「戻る」でシートに来たときも、閉じれば history.back() で一覧に戻れる */
  if (d && openingHash && location.hash === openingHash) history.replaceState({ ...history.state, asFromList: true }, '');
  openingHash = '';
  const canBack = !!d && history.state?.asFromList === true;
  return {
    key: 'assets',   // 一覧とシートで同じ鍵にして、開け閉めしても一覧の縦の位置を保つ
    html: `<section class="scr as">${page()}${tabbar('assets')}${d ? sheet(d) : ''}</section>`,
    mount: root => mount(root, canBack),
  };
}
