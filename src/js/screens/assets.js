/* assets.js — 資産一覧(下のタブ「資産情報」)
   #/assets        資産一覧: 資産総額・評価損益・絞り込み/並び替え・資産ごとの赤/青の帯カード
   #/assets/<id>   その資産の詳しい中身を下からシートで出す(後ろの一覧はそのまま見える)
   絞り込み・並び替えは URL を変えず、この画面の変数で覚える */
import { tabbar, icon, fmt, signed, esc } from '../ui.js';
import { ASSETS, DETAIL } from '../data.js';

/* ---- この画面だけの状態 ---- */
const KINDS = ['国内株式', '外国株式', '国内債券', '外国債券', '投資信託'];
const SORTS = [['std', '標準'], ['value', '評価額の多い順'], ['pl', '損益の多い順']];
let kind = '';          // 絞り込み('' はすべて)
let sortBy = 'std';     // 並び替え
/* 一覧のカードを押して開こうとしている資産の URL(開いたら、その履歴に「一覧から来た」と書き込む) */
let openingHash = '';

/* 評価損益の右上がり矢印(参考画像は先が塗りつぶしの三角) */
const TREND = '<svg class="as-trend" width="34" height="28" viewBox="0 0 34 28" aria-hidden="true">'
  + '<polyline points="3,25.1 14.5,14 18.7,17.4 28.6,7.4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="miter"/>'
  + '<polygon points="25.2,5 32.6,2.6 30.4,10.2" fill="currentColor"/></svg>';

/* 金額の数字と単位を分ける('1,103円' → ['1,103', '円']) */
function split(s) {
  const m = String(s).match(/^([-+]?[\d,.]+)\s*(.*)$/);
  return m ? [m[1], m[2]] : [String(s), ''];
}
const plText = (v, pct, sp = '') => `${signed(v)}円${sp}(${signed(pct, 2)}%)`;
const tone = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');

/* ---- 一覧 ---- */
function items() {
  const list = ASSETS.items.filter(x => !kind || x.kind === kind);
  if (sortBy === 'value') list.sort((a, b) => b.value - a.value);
  if (sortBy === 'pl') list.sort((a, b) => b.pl - a.pl);
  return list;
}

/* 赤(値上がり)/青(値下がり)の帯カード1枚 */
const isPh = s => /^[〇○]+$/.test(s);   // 伏せ字(〇〇〇〇)だけの名前・コード
function card(x) {
  const [pn, pu] = split(x.price);
  /* 単価の単位: 円以外(米ドルなど)は少し離す。国内株式の「円」だけ参考画像どおり少し浮かせる */
  const uc = pu === '円' ? (x.kind === '国内株式' ? ' class="sup"' : '') : ' class="w"';
  return `<li><a class="gcard ${x.tone === 'blue' ? 'blue' : 'red'} as-card${x.code ? '' : ' nocode'}" href="#/assets/${encodeURIComponent(x.id)}" data-open>
    <div class="r1"><span class="pill">${esc(x.kind)}</span>${x.code ? `<span class="cd num${isPh(x.code) ? ' ph' : ''}">${esc(x.code)}</span>` : ''}
      <span class="pill bk">${esc(x.broker)}</span>${x.main ? '<span class="pill mn" aria-label="主口座">主</span>' : ''}</div>
    <div class="r2"><b class="nm${isPh(x.name) ? ' ph' : ''}">${esc(x.name)}</b><span class="qt num">${esc(x.qty)}</span></div>
    <div class="r3"><span class="pr num">${esc(pn)}${pu ? `<small${uc}>${esc(pu)}</small>` : ''}</span>
      <b class="vl num">${fmt(x.value)}<small>円</small></b></div>
    <div class="r4 num">${plText(x.pl, x.plPct)}</div>
  </a></li>`;
}

function listHtml() {
  const list = items();
  return list.length ? list.map(card).join('') : '<li class="as-none">該当する資産はありません</li>';
}

const filterLabel = () => (kind ? `絞り込み(${kind})` : '絞り込み');
const sortLabel = () => `並び替え(${SORTS.find(s => s[0] === sortBy)[1]})`;

function page() {
  const a = ASSETS;
  return `<div class="scr-head as-head"><h1 class="scr-title">資産一覧</h1></div>
    <div class="scr-body as-body">
      <div class="as-sum">
        <div class="as-sum-hd"><h2>資産総額</h2>
          <button type="button" class="info as-about" data-toast="連携している口座の資産を、種類ごとに一覧で確認できます">${icon('info')}資産一覧とは</button></div>
        <div class="as-sum-l up">${TREND}<span>評価損益</span></div>
        <p class="as-total num"><b>${fmt(a.total)}</b><small>円</small></p>
        <p class="as-pl up num">${plText(a.pl, a.plPct, ' ')}</p>
      </div>
      <div class="as-tools">
        <button type="button" class="btn-sm as-tool${kind ? ' on' : ''}" data-menu="filter">${filterLabel()}</button>
        <button type="button" class="btn-sm as-tool${sortBy !== 'std' ? ' on' : ''}" data-menu="sort">${sortLabel()}${icon('chevd')}</button>
      </div>
      <ul class="as-list">${listHtml()}</ul>
    </div>`;
}

/* ---- 詳しい中身(下から出るシート) ---- */
/* 参考画像の 8601 の折れ線を写したもの(data.js の chart より細かい)。[折れ線の箱の中の x, 値] */
const REF_LINE = {
  '8601': { base: 1086.6, chart: [[13, 1082], [32.5, 1099.8], [40.5, 1096.3], [50, 1098], [62, 1104.5], [68.5, 1101.4], [76.5, 1104.8],
    [84, 1101.5], [92.5, 1105], [101, 1101.4], [110, 1099.8], [119, 1098.6], [125, 1098.1], [133.5, 1098.1]] },
};

/* DETAIL にない資産は、一覧の値から同じ形の中身を作る(同じ id なら毎回同じ折れ線) */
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
  const qty = x.kind.endsWith('株式') ? ['保有数', x.qty, '株']
    : x.kind === '投資信託' ? ['保有口数', x.qty, '口'] : ['額面', x.qty, '円'];
  return {
    kind: x.kind, code: x.code, name: x.name, broker: x.broker, acct: x.main ? '主口座' : '',
    date: '2/29 00:00', now: fmt(now, dec), unit: pu || '円', chg, chgPct, dec, chart, base: 0,
    rows: [qty, ['取得単価', fmt(cost, Math.max(2, dec)), pu || '円'], ['取得金額', fmt(x.value - x.pl), '円'], ['評価金額', fmt(x.value), '円']],
    pl: x.pl, plPct: x.plPct,
  };
}
function detailOf(id) {
  const d = Object.hasOwn(DETAIL, id) ? DETAIL[id] : null;
  if (d) {
    const lo = Math.min(...d.chart), hi = Math.max(...d.chart);
    const dec = (String(d.chg).split('.')[1] || '').length;
    return { unit: '円', dec, base: d.chg >= 0 ? lo + (hi - lo) * .2 : lo + (hi - lo) * .8, ...d, ...REF_LINE[id], now: String(d.now) };
  }
  const x = ASSETS.items.find(i => String(i.id) === id);
  return x ? makeDetail(x) : null;
}

/* 当日の値動きの折れ線(場中なので横幅の途中までで終わる。点線は前日の値)
   pts は値の配列(等間隔に並べる)か、[x, 値] の配列。右の値段の文字にかからないよう、mount で fitChart が幅を詰める */
function chart(pts, base, color) {
  const W = 228, H = 58, X0 = 13, X1 = 133.5, T = 4.3, B = 54;
  const xy = pts.map((p, i) => (Array.isArray(p) ? p : [X0 + i * (X1 - X0) / Math.max(1, pts.length - 1), p]));
  const vs = xy.map(p => p[1]);
  const lo = Math.min(...vs, base), hi = Math.max(...vs, base);
  const sy = (B - T) / ((hi - lo) || 1);
  const Y = v => (T + (hi - v) * sy).toFixed(1);
  const d = xy.map(([x, v]) => `${x.toFixed(1)},${Y(v)}`).join(' ');
  return `<svg class="as-chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <line x1="2" x2="${W}" y1="${Y(base)}" y2="${Y(base)}" stroke="${color}" stroke-width="1" stroke-dasharray="2.4 1.3" opacity=".85"/>
    <polyline points="${d}" data-pts="${d}" fill="none" stroke="${color}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

/* 折れ線と点線を、右の値段・前日比の文字の手前で止める(文字が長いときや狭い画面のため)。
   点線は文字の 4.5px 手前まで。それでも折れ線が入らないときは、折れ線を横に縮める */
function fitChart(box) {
  const svg = box.querySelector('.as-chart'), pv = box.querySelector('.pv');
  if (!svg || !pv) return;
  const W = 228, line = svg.querySelector('line'), pl = svg.querySelector('polyline');
  const lim = Math.round(Math.max(40, Math.min(W, pv.getBoundingClientRect().left - svg.getBoundingClientRect().left - 4.5)) * 2) / 2;
  svg.setAttribute('width', lim);
  svg.setAttribute('viewBox', `0 0 ${lim} 58`);
  line.setAttribute('x2', lim);
  const pts = pl.dataset.pts.split(' ').map(p => p.split(',').map(Number));
  const end = Math.max(...pts.map(p => p[0])), room = lim - 10;
  const k = end > room ? room / end : 1;
  pl.setAttribute('points', pts.map(([x, y]) => `${(x * k).toFixed(1)},${y}`).join(' '));
}

/* 単位(円・株・米ドルなど)。円以外の長い単位は、一覧のカードと同じく数字から少し離す */
const unit = (u, small) => {
  const w = u.length > 1 ? ' class="w"' : '';
  return small ? `<small${w}>${esc(u)}</small>` : (w ? `<span${w}>${esc(u)}</span>` : esc(u));
};
function sheet(d) {
  const t = tone(d.chg);
  const color = d.chg < 0 ? '#1d5fc9' : 'var(--up)';   // 折れ線は前日比の文字と同じ色にそろえる(参考画像も線と文字がほぼ同じ色)
  const head = d.kind.endsWith('株式') ? '現在の株価' : d.kind === '投資信託' ? '現在の基準価額' : '現在の単価';
  const rows = d.rows.map(([k, v, u]) => `<div><dt>${esc(k)}</dt><dd class="num">${esc(v)}${unit(u, true)}</dd></div>`).join('');
  return `<div class="sheet-dim as-dim" data-close></div>
    <div class="sheet as-sheet" role="dialog" aria-modal="true" aria-label="${esc(d.name)}の詳細">
      <div class="sheet-grip" data-close aria-hidden="true"></div>
      <div class="as-sh-body">
        <div class="as-sh-tags"><span class="pill gray">${esc(d.kind)}</span>${d.code ? `<span class="cd num">${esc(d.code)}</span>` : ''}
          <span class="pill gray bk">${esc(d.broker)}</span>${d.acct ? `<span class="pill gray">${esc(d.acct)}</span>` : ''}</div>
        <h2 class="as-sh-name">${esc(d.name)}</h2>
        <div class="as-sh-links">
          <button type="button" class="as-ext" data-toast="オンライントレード(外部サイト)を開きます">オンライントレード${icon('ext')}</button>
          <button type="button" class="as-ext" data-toast="DAIWA LIFEPLAN(外部サイト)を開きます">DAIWA LIFEPLAN${icon('ext')}</button>
        </div>
        <div class="as-sh-hd"><h3>${head}</h3><span class="tm num">${esc(d.date)}</span></div>
        <div class="as-sh-price">
          ${chart(d.chart, d.base, color)}
          <p class="pv num"><b>${esc(d.now)}${unit(d.unit)}</b><span class="${t}">${signed(d.chg, d.dec)}(${signed(d.chgPct, 2)}%)</span></p>
        </div>
        <h3 class="as-sh-rt">リアルタイム評価金額<button type="button" class="as-rt-info" aria-label="リアルタイム評価金額について" data-toast="現在の株価をもとに計算した評価金額です">${icon('info')}</button></h3>
        <dl class="as-sh-rows">${rows}
          <div><dt>評価損益</dt><dd class="num ${tone(d.pl)}">${fmt(d.pl)}<small>円</small> (${signed(d.plPct, 2)}%)</dd></div>
        </dl>
        <div class="as-sh-btns">
          <button type="button" class="btn btn-white" data-close>閉じる</button>
          <a class="btn btn-red" href="#/market/index">マーケット情報へ</a>
        </div>
      </div>
    </div>`;
}

/* ---- 絞り込み・並び替えを選ぶシート(URL は変えない) ---- */
/* チェックの印(この画面だけで使う) */
const CHECK = '<svg class="ic as-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function pickerHtml(type) {
  const opts = type === 'filter' ? [['', 'すべて'], ...KINDS.map(k => [k, k])] : SORTS;
  const cur = type === 'filter' ? kind : sortBy;
  return `<div class="sheet-dim as-pick-dim" data-pick-close></div>
    <div class="sheet as-pick" role="dialog" aria-modal="true" aria-label="${type === 'filter' ? '絞り込み' : '並び替え'}">
      <div class="sheet-grip" data-pick-close aria-hidden="true"></div>
      <h2 class="as-pick-hd">${type === 'filter' ? '絞り込み' : '並び替え'}</h2>
      <ul class="as-pick-list" role="listbox">${opts.map(([v, l]) => `<li><button type="button" role="option" data-pick="${esc(v)}" aria-selected="${v === cur}" class="${v === cur ? 'on' : ''}">
        <span>${esc(l)}</span>${v === cur ? CHECK : ''}</button></li>`).join('')}</ul>
      <div class="as-pick-ft"><button type="button" class="btn btn-white" data-pick-close>閉じる</button></div>
    </div>`;
}

function mount(root, canBack) {
  const scr = root.querySelector('.as');
  /* カードを普通に押したときだけ、どの資産を開くかを覚える(Ctrl/⌘/Shift+クリックで別タブに開くときは覚えない) */
  scr.querySelector('.as-list').addEventListener('click', e => {
    const a = e.target.closest('[data-open]');
    if (a && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) openingHash = a.getAttribute('href');
  });
  /* 折れ線を値段の文字の手前で止める(画面の幅が変わったらやり直す) */
  const box = scr.querySelector('.as-sh-price');
  if (box) {
    fitChart(box);
    const ro = new ResizeObserver(() => fitChart(box));
    ro.observe(box);
    window.addEventListener('hashchange', () => ro.disconnect(), { once: true });
  }

  /* 詳しい中身のシートを閉じる(少し下げてから一覧へ) */
  const sh = scr.querySelector('.as-sheet');
  if (sh) {
    const close = () => {
      if (sh.classList.contains('out')) return;
      sh.classList.add('out'); scr.querySelector('.as-dim').classList.add('out');
      setTimeout(() => { if (canBack) history.back(); else location.replace('#/assets'); }, 180);
    };
    sh.parentNode.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', () => document.removeEventListener('keydown', onKey), { once: true });
  }

  /* 絞り込み・並び替え: 選ぶシートを開き、選んだら一覧とボタンの文言を書き換える */
  const openPicker = type => {
    scr.querySelectorAll('.as-pick, .as-pick-dim').forEach(n => n.remove());
    scr.insertAdjacentHTML('beforeend', pickerHtml(type));
    const onKey = e => { if (e.key === 'Escape') done(); };
    window.addEventListener('hashchange', () => document.removeEventListener('keydown', onKey), { once: true });
    const done = () => {
      const p = scr.querySelector('.as-pick'), dim = scr.querySelector('.as-pick-dim');
      document.removeEventListener('keydown', onKey);
      if (!p || p.classList.contains('out')) return;
      p.classList.add('out'); dim.classList.add('out');
      setTimeout(() => { p.remove(); dim.remove(); }, 180);
    };
    document.addEventListener('keydown', onKey);
    scr.querySelectorAll('[data-pick-close]').forEach(b => b.addEventListener('click', done));
    scr.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
      if (type === 'filter') kind = b.dataset.pick; else sortBy = b.dataset.pick;
      scr.querySelector('.as-list').innerHTML = listHtml();
      const [fb, sb] = scr.querySelectorAll('.as-tool');
      fb.textContent = filterLabel(); fb.classList.toggle('on', !!kind);
      sb.innerHTML = sortLabel() + icon('chevd'); sb.classList.toggle('on', sortBy !== 'std');
      scr.querySelector('.as-body').scrollTop = 0;
      done();
    }));
  };
  scr.querySelectorAll('[data-menu]').forEach(b => b.addEventListener('click', () => openPicker(b.dataset.menu)));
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
