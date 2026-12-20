/* stock.js — 銘柄詳細(マーケットの中の画面。下のタブは「マーケット」が選ばれた形)
   #/stock/<code>              銘柄の詳細: 現在値・チャート(1日〜5年。下に出来高)・保有状況・四本値・株価指標・信用残・気配値・
                               関連ニュース・企業情報・関連銘柄。右上の☆で、登録先のウォッチリストを選ぶシートを出す
   関連ニュースの行は、マーケットのニュースの本文(#/market/news/<id>)へ移る。
   (前に使っていた #/stock/<code>/news/<id> で開かれたときも、その本文へ移す)
   コードは '8601' 'AAPL' など(小文字で来ても大文字に直す)。stocks.js に無いコードは、data.js の一覧の行
   (ウォッチリスト・ランキングなど)から作り、それにも無ければ「銘柄が見つかりません」を出す。
   買う・売るは、このアプリでは注文を受けず、オンライントレード(外部サイト)へ案内する */
import * as UI from '../ui.js';
import * as D from '../data.js';
import * as ST from '../store.js';
import { STOCK_NEWS, STOCK_TIME, PERIODS, stockData, deriveStock, series, intraday, chgOf, decOf, decAt, unitOf, tickOf, stopOf, quote, prevDay, todayOf, rng, dispName } from '../stocks.js';

const { icon, tabbar, fmt, signed, esc } = UI;
const FALLBACK = '#/market/watchlist';   // アプリの中に戻る履歴がないとき(URL を直接開いたとき)の戻り先
const COLOR = { up: '#d01c3c', dn: '#2063cc', flat: '#8a8a8a' };   // 値上がり・値下がりの線の色(マーケットの帯カードと同じ)

/* ---- この画面だけの状態 ---- */
let period = '1d';      // 選んでいる期間(ほかの銘柄に移っても、同じ期間で開く)

const isUS = s => s.ccy === 'USD';
const tone = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const price = (s, v) => fmt(v, decAt(s, v));   // 端数のある値だけ小数を出す(一覧の値段と同じ書き方。stocks.js の decAt)
const short = t => t.replace(/^\d{4}\//, '');   // '2025/11/22 15:05' → '11/22 15:05'

/* stocks.js に無いコードは、data.js のどこかの一覧(ウォッチリスト・ランキングなど)に同じコードの行がないか探す */
function findRow(code) {
  const seen = new Set();
  const walk = v => {
    if (!v || typeof v !== 'object' || seen.has(v)) return null;
    seen.add(v);
    if (Array.isArray(v)) { for (const x of v) { const r = walk(x); if (r) return r; } return null; }
    if (String(v.code) === code && v.name && v.price != null && v.chg != null) return v;
    for (const x of Object.values(v)) { const r = walk(x); if (r) return r; }
    return null;
  };
  for (const v of Object.values(D)) { const r = walk(v); if (r) return r; }
  return null;
}
const lookup = code => stockData(code) || (findRow(code) ? deriveStock(code, findRow(code)) : null);

/* 大きな金額(円・米ドル): 1兆以上は「42.39兆円」、100億以上は「3,842億円」、それより下は「134.7億円」「5,200万円」
   (「42兆3,935億円」の形は、2列の表に入りきらず折り返してしまうので、兆は小数2けたで出す) */
function big(n, unit) {
  if (n == null) return '--';
  if (n >= 1e12) return `${fmt(n / 1e12, 2)}兆${unit}`;
  if (n >= 1e10) return `${fmt(Math.round(n / 1e8))}億${unit}`;
  if (n >= 1e8) return `${fmt(n / 1e8, 1)}億${unit}`;
  return `${fmt(Math.round(n / 1e4))}万${unit}`;
}
/* 金額の終わりの単位(円・米ドル)だけを小さく('1兆6,318億円' → '1兆6,318億<small>円</small>') */
const smallUnit = t => t.replace(/(円|米ドル)$/, '<small>$1</small>');
/* 米ドルを円にした目安(為替タブの米ドル/円の売値で) */
function usdJpy() {
  const r = (D.FX || []).find(x => x.pair === '米ドル/円');
  const v = r ? parseFloat(String(r.bid).replace(/,/g, '')) : NaN;
  return v > 0 ? v : null;
}

/* ---- チャート ----
   横幅は画面に合わせて mount で描き直す(最初は 343px で描いておく)。右に値段の目盛り、下に時刻・日付の目盛り。
   期間の中の高値・安値に印と値段、1日は前日終値の点線、右の目盛りの所に現在値(と前日終値)の札を出す。
   値段の線の下に出来高の棒(出来高の分からない銘柄は出さず、その分だけ値段の線を低くまで使う) */
const CH = { ax: 52, top: 24, low: 20, foot: 22, vol: 34 };   // 右の目盛りの幅 / 上の余白(高値の文字) / 値段の線の下の余白(安値の文字) / 横軸の帯 / 出来高の帯
const hasVol = sr => !!sr.vol && sr.vol.some(v => v > 0);
const chartH = sr => 214 + (hasVol(sr) ? CH.vol : 0);
/* 出来高の短い書き方(目盛り・触ったときの札): 1.2億株 / 1,215万株 / 3.4万株 / 800株 */
const volText = (n, unit = '株') => (n >= 1e8 ? `${fmt(n / 1e8, 2)}億${unit}` : n >= 1e6 ? `${fmt(Math.round(n / 1e4))}万${unit}` : n >= 1e4 ? `${fmt(n / 1e4, 1)}万${unit}` : `${fmt(n)}${unit}`);
function niceStep(range, n = 4) {
  const raw = range / n, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
function chartSvg(s, sr, W) {
  const vs = hasVol(sr) ? sr.vol : null;
  const pw = W - CH.ax, H = chartH(sr), y0 = CH.top, yb = H - CH.foot, yv = yb - (vs ? CH.vol : 0), y1 = yv - CH.low;
  const vals = sr.pts, hasBase = sr.base != null;
  const mx = Math.max(...vals), mn = Math.min(...vals);
  const lo0 = Math.min(mn, hasBase ? sr.base : mn), hi0 = Math.max(mx, hasBase ? sr.base : mx);
  const pad = (hi0 - lo0) * .03 || Math.max(hi0 * .002, tickOf(s, hi0));
  const lo = lo0 - pad, hi = hi0 + pad;
  const Y = v => y0 + (hi - v) / (hi - lo) * (y1 - y0), X = x => x * pw;
  const last = vals[vals.length - 1], first = sr.from;
  const t = tone(+(last - first).toFixed(4)), color = COLOR[t || 'flat'];
  const px = sr.x.map(X), py = vals.map(Y);
  const pts = px.map((x, i) => `${x.toFixed(1)},${py[i].toFixed(1)}`).join(' ');
  /* 右の札(現在値・前日終値)。重なるときは前日終値の札をずらす */
  const tagY = v => Math.min(yv - 9, Math.max(9, Y(v)));
  const nowY = tagY(last);
  let baseY = hasBase ? tagY(sr.base) : null;
  if (baseY != null && Math.abs(baseY - nowY) < 18) baseY = nowY + (baseY >= nowY ? 18 : -18);
  if (baseY != null) baseY = Math.min(yv - 9, Math.max(9, baseY));
  /* 横の目盛り線と値段(札にかかるものは文字を出さない) */
  const step = niceStep(hi - lo), sd = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  let grid = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    const y = Y(v);
    if (y < 4 || y > yv - 4) continue;
    const near = Math.abs(y - nowY) < 15 || (baseY != null && Math.abs(y - baseY) < 15);
    grid += `<line x1="0" x2="${pw}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" class="g"/>`
      + (near ? '' : `<text x="${pw + 6}" y="${(y + 3.6).toFixed(1)}" class="gl">${fmt(v, sd)}</text>`);
  }
  /* 下の目盛り(端の文字は内側に寄せる) */
  const ticks = sr.ticks.map(([x, l]) => {
    const xx = X(x), a = xx < 16 ? 'start' : xx > pw - 16 ? 'end' : 'middle';
    return `<line x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="4" y2="${yb}" class="v"/><text x="${xx.toFixed(1)}" y="${H - 6}" text-anchor="${a}" class="xl">${esc(l)}</text>`;
  }).join('');
  /* 高値・安値の印(いちばん最初に付けた所) */
  const mark = (i, label, up) => {
    const x = px[i], y = py[i], a = x < 48 ? 'start' : x > pw - 48 ? 'end' : 'middle';
    const tx = a === 'start' ? Math.max(0, x - 3) : a === 'end' ? x + 3 : x;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" class="${up ? 'hm' : 'lm'}"/>`
      + `<text x="${tx.toFixed(1)}" y="${(up ? y - 7 : y + 15).toFixed(1)}" text-anchor="${a}" class="${up ? 'hl' : 'll'}">${label} ${price(s, up ? mx : mn)}</text>`;
  };
  const tag = (y, v, cls) => `<rect x="${pw + 2}" y="${(y - 8.5).toFixed(1)}" width="${CH.ax - 2}" height="17" rx="3" class="${cls}"/>`
    + `<text x="${pw + 6}" y="${(y + 3.8).toFixed(1)}" class="tg">${price(s, v)}</text>`;
  /* 出来高の棒(点と点の間の半分ほどの幅。同じ位置に2本来る所=1週の日の切れ目は、左右に少しずらす) */
  let vbars = '';
  if (vs) {
    const vmax = Math.max(...vs), dx = px.slice(1).map((x, i) => x - px[i]).filter(v => v > .01).sort((a, b) => a - b);
    const bw = Math.max(1, Math.min(5, (dx[dx.length >> 1] || pw) * .62)), hv = CH.vol - 8;
    vbars = `<line x1="0" x2="${pw}" y1="${yv}" y2="${yv}" class="g"/><text x="${pw + 6}" y="${yv + 11}" class="vl">出来高</text>`
      + `<text x="${pw + 6}" y="${yv + 24}" class="gl">${volText(vmax, '')}</text><path class="vb" d="${vs.map((v, i) => {
        if (!(v > 0)) return '';
        const off = px[i + 1] != null && Math.abs(px[i + 1] - px[i]) < .01 ? -bw * .6 : i && Math.abs(px[i] - px[i - 1]) < .01 ? bw * .6 : 0;
        const h = Math.max(.6, v / vmax * hv), x = Math.min(pw - bw, Math.max(0, px[i] - bw / 2 + off));
        return `M${x.toFixed(1)},${yb}v-${h.toFixed(1)}h${bw.toFixed(1)}v${h.toFixed(1)}z`;
      }).join('')}"/>`;
  }
  return {
    geo: { px, py, pw },
    html: `<svg class="st-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(dispName(s.name))}の株価チャート ${esc(sr.range)} 高値${price(s, mx)} 安値${price(s, mn)}">
      <defs><linearGradient id="st-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}${ticks}
      <line x1="0" x2="${pw}" y1="${yb}" y2="${yb}" class="ax"/>
      ${sr.seam != null ? `<line x1="${X(sr.seam).toFixed(1)}" x2="${X(sr.seam).toFixed(1)}" y1="4" y2="${yb}" class="sm"/>` : ''}
      ${hasBase ? `<line x1="0" x2="${pw}" y1="${Y(sr.base).toFixed(1)}" y2="${Y(sr.base).toFixed(1)}" class="bl"/>` : ''}
      ${vbars}
      <path d="M${px[0].toFixed(1)},${yv} L${pts.replace(/ /g, ' L')} L${px[px.length - 1].toFixed(1)},${yv} Z" fill="url(#st-fill)"/>
      <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
      ${mark(vals.indexOf(mx), '高値', true)}${mark(vals.indexOf(mn), '安値', false)}
      <circle cx="${px[px.length - 1].toFixed(1)}" cy="${py[py.length - 1].toFixed(1)}" r="3.2" fill="${color}" class="dot"/>
      ${baseY != null ? tag(baseY, sr.base, 'tb') : ''}${tag(nowY, last, t === 'dn' ? 'tn dn' : t === 'up' ? 'tn up' : 'tn')}
      <g class="st-x" style="display:none"><line y1="4" y2="${yb}" class="xv"/><circle r="4" fill="${color}" class="xd"/></g>
    </svg>`,
  };
}

/* 期間を選んだ所の下の1行(1日は前日終値、ほかは期間の騰落)と、期間の文字 */
function changeRow(s, sr, per) {
  const d = decOf(s);
  if (per === '1d') return `<span class="lb">前日終値</span><b class="num">${price(s, s.prev)}</b><span class="rg num">${esc(sr.range)}</span>`;
  const c = +(sr.pts[sr.pts.length - 1] - sr.from).toFixed(d), pct = c / sr.from * 100;
  const label = (sr.since || PERIODS.find(p => p[0] === per)[1]) + 'の騰落';
  return `<span class="lb">${label}</span><b class="num ${tone(c)}">${signed(c, decAt(s, c))}(${signed(pct, 2)}%)</b><span class="rg num">${esc(sr.range)}</span>`;
}

/* ---- 数字の表(四本値・株価指標・保有状況) ---- */
const infoBtn = (label, text) => `<button type="button" class="st-i" data-toast="${esc(text)}" aria-label="${esc(label)}について">${icon('info')}</button>`;
const kv = (label, value, sub = '', info = '', cls = '') => `<div class="st-kv-i"><dt>${esc(label)}${info}</dt>
  <dd><b class="num ${cls}">${value}</b>${sub ? `<small class="num">${sub}</small>` : ''}</dd></div>`;

function ohlc(s, code) {
  const u = unitOf(s), it = intraday(code), mk = isUS(s) ? 'US' : 'JP';
  return `<dl class="st-kv">
    ${kv('始値', price(s, s.open), mk === 'JP' ? '9:00' : '23:30')}
    ${kv('高値', price(s, s.high), it.hiAt)}
    ${kv('安値', price(s, s.low), it.loAt)}
    ${kv('前日終値', price(s, s.prev), prevDay(code))}
    ${kv('出来高', s.vol == null ? '--' : fmt(s.vol) + '<small>株</small>')}
    ${kv('売買代金', s.val == null ? '--' : smallUnit(big(s.val, u)), '', infoBtn('売買代金', 'その日に売買が成立した金額の合計です'))}
  </dl>`;
}
function metrics(s) {
  const u = unitOf(s), us = isUS(s);
  const cap = s.shares == null ? '--' : smallUnit(big(s.price * s.shares, u));
  const yld = s.dps ? fmt(s.dps / s.price * 100, 2) + '<small>%</small>' : '--';
  const times = (v, d) => (v == null ? '--' : `${fmt(v, d)}<small>倍</small>`);
  const minBuy = s.price * (s.unit || 1);
  const jpy = us ? usdJpy() : null;
  const [yh, yhAt, yl, ylAt] = s.ytd;
  return `<dl class="st-kv">
    ${kv('時価総額', cap, '', infoBtn('時価総額', '株価×発行済株式数で、会社の規模の目安です'))}
    ${kv('PER', times(s.per, 1), s.per == null ? '' : '会社予想', infoBtn('PER', '株価が1株あたり利益(今期の会社予想)の何倍かを示します。低いほど割安とされます'))}
    ${kv('PBR', times(s.pbr, 2), s.pbr == null ? '' : '実績', infoBtn('PBR', '株価が1株あたり純資産(前期の実績)の何倍かを示します。1倍を下回ると、解散価値より安いとされます'))}
    ${kv('配当利回り', yld, s.dps ? `1株 ${fmt(s.dps, us ? 2 : s.dps % 1 ? 1 : 0)}${us ? '米ドル' : '円'}` : s.dps === 0 ? '無配' : '', infoBtn('配当利回り', '株価に対する1年間の配当(今期の会社予想)の割合です'))}
    ${kv('単元株数', `${fmt(s.unit || 1)}<small>株</small>`)}
    ${kv('最低購入代金', `${fmt(minBuy, us ? 2 : 0)}<small>${u}</small>`, jpy ? `約${fmt(Math.round(minBuy * jpy))}円` : '')}
    ${s.derived ? '' : kv('年初来高値', price(s, yh), yhAt)}
    ${s.derived ? '' : kv('年初来安値', price(s, yl), ylAt)}
  </dl>`;
}

/* ---- 信用残(日本株だけ) ----
   信用取引で買われた(売られた)まま、まだ返済されていない株数。毎週末の残高が次の週の第2営業日に出るので、
   11/22 の時点で見られる最新は 11/14 の残高。数はその銘柄の出来高と発行済株式数から、コードごとに毎回同じ値で作る */
const MARGIN_AT = '11/14';
function margin(s, code) {
  if (isUS(s) || s.derived || !s.vol || !s.shares) return '';
  const r = rng(code + ':m'), u = s.unit || 100, round = v => Math.round(v / u) * u;
  const buy = Math.max(u, round(Math.min(s.vol * (.8 + r() * 2.2), s.shares * (.03 + r() * .06))));
  const sell = Math.max(u, round(buy / (s.shares > 1e9 ? 1.3 + r() * 3 : 2 + r() * 9)));   // 大型株は売り残も多く、倍率が低め
  const dB = round(buy * (r() * .3 - .12)), dS = round(sell * (r() * .36 - .18));
  const wk = v => `前週比 ${signed(v)}株`;
  return `<section class="st-sec" aria-labelledby="st-h-mg"><div class="st-h"><h2 id="st-h-mg">信用残</h2><span class="st-asof num">${MARGIN_AT} 時点</span></div>
    <dl class="st-kv">
      ${kv('信用買残', `${fmt(buy)}<small>株</small>`, wk(dB))}
      ${kv('信用売残', `${fmt(sell)}<small>株</small>`, wk(dS))}
      ${kv('信用倍率', `${fmt(buy / sell, 2)}<small>倍</small>`, '', infoBtn('信用倍率', '信用買残を信用売残で割った値です。高いほど、この先の返済の売りが多く控えているとされます'))}
      ${kv('信用区分', '貸借銘柄', '', infoBtn('信用区分', '制度信用取引で、信用買いと信用売り(空売り)の両方ができる銘柄です'))}
    </dl>
  </section>`;
}

/* 保有している銘柄なら、資産一覧と同じ数字で保有状況を出す(資産の詳細へ移れる) */
function holding(s, code) {
  const x = (D.ASSETS?.items || []).find(i => String(i.code) === code);
  if (!x) return '';
  const det = D.DETAIL?.[x.id];
  const row = k => det?.rows?.find(r => r[0] === k);
  const qty = row('保有数') || row('保有口数');
  const d = decOf(s), u = unitOf(s);
  const cost = row('取得単価')?.[1] ?? fmt(s.price / (1 + x.plPct / 100), Math.max(2, d));
  const val = row('評価金額')?.[1] ?? fmt(x.value);
  const pl = det ? det.pl : x.pl, plPct = det ? det.plPct : x.plPct;
  return `<section class="st-sec st-hold" aria-labelledby="st-h-hold">
    <div class="st-h"><h2 id="st-h-hold">保有状況</h2><a class="st-more" href="#/assets/${encodeURIComponent(x.id)}">資産の詳細${icon('chevr')}</a></div>
    <div class="st-tags"><span class="pill gray">${esc(x.broker)}</span>${x.main ? '<span class="pill gray">主口座</span>' : ''}<span class="pill gray">${x.acctType === 'NISA' ? 'NISA口座' : '特定口座'}</span></div>
    <dl class="st-kv">
      ${kv('保有数', `${esc(qty ? qty[1] : x.qty)}<small>株</small>`)}
      ${kv('取得単価', `${esc(cost)}<small>${u}</small>`)}
      ${kv('評価金額', `${esc(val)}<small>円</small>`)}
      ${kv('評価損益', `${signed(pl)}<small>円</small>`, `${signed(plPct, 2)}%`, '', tone(pl))}
    </dl>
  </section>`;
}

/* ---- 気配値 ----
   日本株は売り・買い5本ずつと、その外側の数(OVER・UNDER)。数量は出来高に合わせて作る(コードごとに毎回同じ)。
   ストップ高のときは売りの気配がなく、上限の値段に買いが並ぶ。米国株は最良の気配だけ */
function board(s, code) {
  const r = rng(code + ':b'), unit = s.unit || 1, base = s.vol ? s.vol / 900 : 20000;
  const q = (k = 1) => Math.max(unit, Math.round(base * k * (.35 + r() * 1.3) / unit) * unit);
  if (isUS(s)) {   // 米国株の数量は100株単位で出す
    const lot = () => Math.max(100, Math.round(base * .004 * (.35 + r() * 1.3) / 100) * 100);
    const ask = +(s.price + .02).toFixed(2), bid = +(s.price - .02).toFixed(2);
    return `<table class="st-board us"><thead><tr><th>売数量</th><th>値段</th><th>買数量</th></tr></thead><tbody>
      <tr class="ask"><td class="num">${fmt(lot())}</td><td class="num">${price(s, ask)}</td><td></td></tr>
      <tr class="bid"><td></td><td class="num">${price(s, bid)}</td><td class="num">${fmt(lot())}</td></tr>
    </tbody></table>
    <p class="st-bnote">米国株は、最良の売り・買いの気配だけを表示しています。</p>`;
  }
  const up = v => +(v + tickOf(s, v + 1e-9)).toFixed(2), dn = v => +(v - tickOf(s, v - 1e-9)).toFixed(2);
  const stop = stopOf(s);
  const asks = [], bids = [];
  /* ストップ高は売りの気配がなく、上限の値段に買いが大量に並ぶ。ストップ安はその逆(下限の値段に売りが並び、買いの気配がない) */
  if (stop !== 'S高') { let p = stop === 'S安' ? s.price : up(s.price); for (let k = 0; k < 5; k++) { asks.push([p, stop === 'S安' && !k ? q(40) : q(1 + k * .15)]); p = up(p); } }
  if (stop !== 'S安') { let p = s.price; for (let k = 0; k < 5; k++) { bids.push([p, stop === 'S高' && !k ? q(40) : q(1 + k * .15)]); p = dn(p); } }
  const outer = list => (list.length ? Math.round(list.reduce((a, b) => a + b[1], 0) * (6 + r() * 6) / unit) * unit : 0);
  const over = outer(asks), under = outer(bids);
  const mxq = Math.max(...asks.map(a => a[1]), ...bids.map(b => b[1]));
  const bar = n => `<i style="width:${Math.max(4, Math.round(n / mxq * 100))}%"></i>`;
  const sMark = `<span class="st-stop${stop === 'S安' ? ' low' : ''}" aria-label="${stop === 'S高' ? 'ストップ高' : 'ストップ安'}">S</span>`;
  return `<table class="st-board"><thead><tr><th>売数量</th><th>値段</th><th>買数量</th></tr></thead><tbody>
    <tr class="ov"><td class="num">${over ? fmt(over) : '--'}</td><td>OVER</td><td></td></tr>
    ${asks.length ? asks.slice().reverse().map(([p, n], k, all) => { const now = stop === 'S安' && k === all.length - 1;
      return `<tr class="ask${now ? ' now' : ''}"><td class="num">${bar(n)}<span>${fmt(n)}</span></td><td class="num">${price(s, p)}${now ? sMark : ''}</td><td></td></tr>`; }).join('')
      : '<tr class="ask none"><td colspan="3">売りの気配はありません(ストップ高)</td></tr>'}
    ${bids.length ? bids.map(([p, n], k) => `<tr class="bid${k ? '' : ' now'}"><td></td><td class="num">${price(s, p)}${!k && stop ? sMark : ''}</td><td class="num">${bar(n)}<span>${fmt(n)}</span></td></tr>`).join('')
      : '<tr class="bid none"><td colspan="3">買いの気配はありません(ストップ安)</td></tr>'}
    <tr class="un"><td></td><td>UNDER</td><td class="num">${under ? fmt(under) : '--'}</td></tr>
  </tbody></table>`;
}

/* ---- 関連ニュース ----
   銘柄ごとの記事(stocks.js)と、マーケットのニュース(data.js)のうち、この銘柄が出てくるものを新しい順に */
const ALL_NEWS = () => [...STOCK_NEWS, ...(Array.isArray(D.NEWS) ? D.NEWS : [])];
const newsOf = code => ALL_NEWS().filter(n => (n.codes || []).includes(code)).sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
const NEWS_SHOW = 3;   // はじめに出す件数(残りは「もっと見る」で出す)
const newsItem = (code, n, i) => `<li${i >= NEWS_SHOW ? ' class="more" hidden' : ''}><a class="st-nitem" href="#/market/news/${encodeURIComponent(n.id)}">
    <span class="hd"><span class="tm num">${short(n.time)}</span><span class="pill gray">${esc(n.src || n.cat || 'ニュース')}</span></span>
    <b class="tt">${esc(n.title)}</b>${icon('chevr')}
  </a></li>`;
function newsList(code) {
  const list = newsOf(code);
  if (!list.length) return '<p class="st-empty">この銘柄に関連するニュースはありません。</p>';
  return `<ul class="st-news">${list.map((n, i) => newsItem(code, n, i)).join('')}</ul>`
    + (list.length > NEWS_SHOW ? `<button type="button" class="st-morebtn" aria-expanded="false" data-n="${list.length}">もっと見る(全${list.length}件)${icon('chevd')}</button>` : '');
}
/* ---- 関連銘柄 ---- */
function related(s) {
  const qs = (s.rel || []).map(c => quote(c)).filter(Boolean);
  if (!qs.length) return '';
  return `<section class="st-sec" aria-labelledby="st-h-rel"><h2 id="st-h-rel" class="st-h2">関連銘柄</h2>
    <ul class="st-rel">${qs.map(q => `<li><a href="#/stock/${encodeURIComponent(q.code)}">
      <span class="l"><b class="nm">${esc(q.name)}</b><span class="cd num">${esc(q.code)}　${esc(q.market)}</span></span>
      <span class="r"><b class="pr num">${q.price}</b><span class="ch num ${q.tone === 'blue' ? 'dn' : 'up'}">${q.chg}</span></span>${icon('chevr')}</a></li>`).join('')}</ul>
  </section>`;
}

/* ---- 画面 ---- */
/* 上の帯: 銘柄名の下は、ふだんはコードと市場。現在値が見えなくなるまで下へ動かしたら、現在値と前日比に替える */
const starLabel = on => (on ? 'ウォッチリストに登録済み(登録先を変える)' : 'ウォッチリストに登録');
function head(s, code, watch) {
  const on = watch && ST.isWatched(code);
  let sub = '';
  if (s) {
    const { chg, pct } = chgOf(s);
    sub = `<div class="st-sub"><p class="st-cd num">${esc(code)}　${esc(s.market)}</p>
      <p class="st-mini num" aria-hidden="true"><b>${price(s, s.price)}</b>${unitOf(s)}<span class="${tone(chg)}">${signed(chg, decAt(s, chg))}(${signed(pct, 2)}%)</span></p></div>`;
  }
  return `<div class="scr-head st-head">
    <a class="st-back" href="${FALLBACK}" aria-label="前の画面に戻る">${icon('chevl')}</a>
    <div class="st-ttl"><h1>${esc(s ? dispName(s.name) : '銘柄詳細')}</h1>${sub}</div>
    ${watch ? `<button type="button" class="st-star${on ? ' on' : ''}" aria-haspopup="dialog" aria-label="${starLabel(on)}">${icon(on ? 'star-f' : 'star')}</button>` : ''}
  </div>`;
}

/* ---- ウォッチリストに登録するシート ----
   ☆を押すと、4つのリストを並べたシートを出す。押したリストにすぐ足す/外す(ほかのリストはそのまま)。
   中身の並べ替え・リスト名の変更は、マーケットの「ウォッチリスト」のタブで行う */
const MAX_WATCH = 50;   // 1つのリストに登録できる数(マーケットのウォッチリストと同じ)
const CHECK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5 10 17 18.5 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let wlSeq = 0;
function openWatchSheet(s, code, onChange) {
  const n = ++wlSeq;
  const row = (l, i) => {
    const on = l.codes.includes(code);
    return `<li><button type="button" role="checkbox" aria-checked="${on}" data-i="${i}" class="${on ? 'on' : ''}">
      <span class="ck">${CHECK}</span><span class="nm">${esc(l.name)}</span><span class="n num">${l.codes.length}銘柄</span></button></li>`;
  };
  /* 押すたびのトーストはシートの行に重なるので出さず(チェックの印で分かる)、閉じたときに今の登録先をまとめて知らせる */
  const before = ST.watchLists().map(l => l.codes.includes(code)).join();
  const sheet = UI.openSheet({
    cls: 'st-wl', labelledby: `st-wl-h${n}`, describedby: `st-wl-p${n}`,
    onClose: r => {
      const lists = ST.watchLists();
      if (r === 'route' || lists.map(l => l.codes.includes(code)).join() === before) return;
      const names = lists.filter(l => l.codes.includes(code)).map(l => `「${l.name}」`);
      UI.toast(names.length ? `${names.join('')}に登録しました` : 'ウォッチリストから外しました');
    },
    html: `<h2 class="st-wl-hd" id="st-wl-h${n}">ウォッチリストに登録</h2>
      <p class="st-wl-sub" id="st-wl-p${n}"><b>${esc(dispName(s.name))}<span class="num">(${esc(code)})</span></b><br>登録するリストを選んでください(複数可)</p>
      <ul class="st-wl-list" aria-label="ウォッチリスト">${ST.watchLists().map(row).join('')}</ul>
      <button type="button" class="st-wl-go" data-wl-go>ウォッチリストを見る${icon('chevr')}</button>
      <div class="st-wl-ft"><button type="button" class="btn btn-red" data-sheet-close>完了</button></div>`,
  });
  let lastAdded = -1;
  sheet.el.querySelector('.st-wl-list').addEventListener('click', e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const i = +b.dataset.i, l = ST.watchLists()[i];
    if (!l.codes.includes(code) && l.codes.length >= MAX_WATCH) { UI.toast(`1つのリストに登録できるのは${MAX_WATCH}銘柄までです`); return; }
    const on = ST.toggleInList(code, i);
    if (on) lastAdded = i;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    b.querySelector('.n').textContent = `${l.codes.length}銘柄`;
    if (on && !UI.calm?.()) b.querySelector('.ck').animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
    onChange();
  });
  /* 「ウォッチリストを見る」: いま足したリスト(なければ、この銘柄が入っている最初のリスト)を開く */
  sheet.el.querySelector('[data-wl-go]').addEventListener('click', () => {
    const lists = ST.watchLists(), i = lastAdded >= 0 && lists[lastAdded]?.codes.includes(code) ? lastAdded : lists.findIndex(l => l.codes.includes(code));
    if (i >= 0) ST.setWatchCur(i);
    sheet.close('ok');
    location.hash = '#/market/watchlist';
  });
}

function page(s, code) {
  const u = unitOf(s), { chg, pct } = chgOf(s), stop = stopOf(s), us = isUS(s);
  const sr = series(code, period), ch = chartSvg(s, sr, 343);
  const watch = ['isWatched', 'watchLists', 'toggleInList', 'setWatchCur'].every(k => typeof ST[k] === 'function');
  /* 見出しや一覧は英数字を半角にした名前で出すので、東証の正式な表記(「ＫＤＤＩ」など)が違うときだけ、企業情報に載せる */
  const co = [['正式表記', dispName(s.name) !== s.name ? s.name : ''], ['業種', s.sector], ['市場', s.market], ['決算期', s.fy], ['本社', s.hq], ['上場日', s.listed]].filter(x => x[1]);
  /* きょう年初来の高値・安値を付けたら、その印(作った銘柄は年初来の値が分からないので出さない) */
  const td = todayOf(code);
  const ytdMark = s.derived ? '' : s.ytd[1] === td && s.ytd[0] === s.high ? '<span class="st-ytd up">年初来高値</span>'
    : s.ytd[3] === td && s.ytd[2] === s.low ? '<span class="st-ytd dn">年初来安値</span>' : '';
  return `<section class="scr st">
    ${head(s, code, watch)}
    <div class="scr-body st-body">
      <section class="st-top" aria-label="現在値">
        <p class="st-price num"><b>${price(s, s.price)}</b><small>${u}</small></p>
        <p class="st-chg num ${tone(chg)}"><span class="lb">前日比</span>${signed(chg, decAt(s, chg))}(${signed(pct, 2)}%)${stop ? `<span class="st-stop${stop === 'S安' ? ' low' : ''}">${stop === 'S高' ? 'ストップ高' : 'ストップ安'}</span>` : ''}${ytdMark}</p>
        <p class="st-time num">${icon('clock')}${STOCK_TIME[us ? 'US' : 'JP']} 現在<span class="st-state${us ? ' end' : ''}">${us ? '取引終了' : '取引時間中'}</span></p>
      </section>
      <section class="st-sec st-chartsec" aria-label="チャート">
        <div class="st-per" role="tablist" aria-label="チャートの期間">${PERIODS.map(([k, l]) =>
          `<button type="button" role="tab" data-per="${k}" class="${k === period ? 'on' : ''}" aria-selected="${k === period}">${l}</button>`).join('')}</div>
        <p class="st-crow">${changeRow(s, sr, period)}</p>
        <div class="st-chart">${ch.html}<div class="st-tip num" hidden></div></div>
      </section>
      ${holding(s, code)}
      <section class="st-sec" aria-labelledby="st-h-ohlc"><h2 id="st-h-ohlc" class="st-h2">四本値・出来高</h2>${ohlc(s, code)}</section>
      <section class="st-sec" aria-labelledby="st-h-mt"><h2 id="st-h-mt" class="st-h2">株価指標</h2>${metrics(s)}</section>
      ${margin(s, code)}
      <section class="st-sec" aria-labelledby="st-h-bd"><div class="st-h"><h2 id="st-h-bd">気配値</h2><span class="st-asof num">${STOCK_TIME[us ? 'US' : 'JP']} 現在</span></div>${board(s, code)}</section>
      <section class="st-sec" aria-labelledby="st-h-nw"><h2 id="st-h-nw" class="st-h2">関連ニュース</h2>${newsList(code)}</section>
      ${s.about ? `<section class="st-sec" aria-labelledby="st-h-co"><h2 id="st-h-co" class="st-h2">企業情報</h2>
        <dl class="st-co">${co.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <p class="st-about">${esc(s.about)}</p></section>` : ''}
      ${related(s)}
      <p class="st-note">PER・配当利回りは今期の会社予想、PBRは前期の実績にもとづいて計算しています。最低購入代金は売買単位(${fmt(s.unit || 1)}株)で買うときの金額の目安で、手数料などは含みません${us ? '(円は為替タブの米ドル/円で計算した目安です)' : ''}。${us ? '米国株の値段は現地の取引所のもので、時刻は日本時間です。' : ''}株価のお取引はオンライントレードで行えます。</p>
    </div>
    <div class="st-act">
      <button type="button" class="btn st-sell" data-ext="オンライントレード">売る</button>
      <button type="button" class="btn st-buy" data-ext="オンライントレード">買う</button>
    </div>
    ${tabbar('market')}
  </section>`;
}

/* コードが無い(#/stock だけ)ときは「選ばれていない」、知らないコードのときは「見つからない」と、理由を分けて出す */
function notFoundPage(code) {
  const msg = code
    ? `コード「<span class="num">${esc(code)}</span>」の銘柄は見つかりませんでした。<br>コードが変わったか、上場が廃止された可能性があります。`
    : '銘柄検索から銘柄を選んでください。';
  return {
    key: 'stock/none/' + code,
    html: `<section class="scr st st-nf">
      ${head(null, code, false)}
      <div class="scr-body st-body">
        <div class="st-nf-box">
          <span class="st-nf-ic">${icon('search')}</span>
          <h2>${code ? '銘柄が見つかりません' : '銘柄が選ばれていません'}</h2>
          <p>${msg}</p>
          <a class="btn btn-red" href="#/market/search">銘柄検索へ</a>
          <button type="button" class="btn btn-white" data-st-back>前の画面に戻る</button>
        </div>
      </div>
      ${tabbar('market')}
    </section>`,
    mount: root => root.querySelectorAll('.st-back, [data-st-back]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); back(); })),
  };
}

/* 前の画面へ(アプリの中に戻る履歴がなければ、ウォッチリストへ) */
function back() {
  if (typeof UI.goBack === 'function') UI.goBack(FALLBACK);
  else location.replace(FALLBACK);
}

/* ---- 動き ---- */
function mount(root, s, code) {
  const scr = root.querySelector('.scr.st');
  scr.querySelector('.st-back').addEventListener('click', e => { e.preventDefault(); back(); });

  /* ウォッチリストの☆: 登録先を選ぶシートを出す(store.js に覚える。ウォッチリストのタブにもすぐ反映される)。
     どれかのリストに入っていれば☆を塗る */
  const star = scr.querySelector('.st-star');
  star?.addEventListener('click', () => openWatchSheet(s, code, () => {
    const on = ST.isWatched(code), was = star.classList.contains('on');
    if (on === was) return;
    star.classList.toggle('on', on);
    star.setAttribute('aria-label', starLabel(on));
    star.innerHTML = icon(on ? 'star-f' : 'star');
    if (on && !UI.calm?.()) star.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 280, easing: 'ease-out' });
  }));

  /* 現在値が上へ隠れたら、上の帯の銘柄名の下を現在値と前日比に替える */
  const body = scr.querySelector('.scr-body'), top = scr.querySelector('.st-top'), hd = scr.querySelector('.st-head');
  const mini = () => hd.classList.toggle('mini', body.scrollTop > top.offsetHeight - 8);
  body.addEventListener('scroll', mini, { passive: true });
  requestAnimationFrame(mini);   // 戻ってきて、下へ動かした位置から始まるときも合わせる

  /* チャート: 期間を選ぶと描き直す。横幅が変わっても描き直す。触った所の日時と値段を出す */
  const box = scr.querySelector('.st-chart'), tip = box.querySelector('.st-tip'), crow = scr.querySelector('.st-crow');
  let sr = series(code, period), geo = null, hideTimer = 0;
  const draw = () => {
    const W = Math.max(240, Math.round(box.clientWidth));
    const ch = chartSvg(s, sr, W);
    box.querySelector('.st-svg').outerHTML = ch.html;
    geo = ch.geo;
    tip.hidden = true;
  };
  draw();
  const ro = new ResizeObserver(() => { if (geo && Math.abs(box.clientWidth - (geo.pw + CH.ax)) > 1) draw(); });
  ro.observe(box);
  window.addEventListener('hashchange', () => ro.disconnect(), { once: true });
  /* 期間の札は ←→(Home・End)でも選べる(タブの決まりどおり、選んだ札へフォーカスも移す) */
  scr.querySelector('.st-per').addEventListener('keydown', e => {
    const bs = [...scr.querySelectorAll('[data-per]')], i = bs.indexOf(document.activeElement);
    if (i < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length;
    bs[j].focus();
    bs[j].click();
  });
  scr.querySelector('.st-per').addEventListener('click', e => {
    const b = e.target.closest('[data-per]');
    if (!b || b.dataset.per === period) return;
    period = b.dataset.per;
    scr.querySelectorAll('[data-per]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    sr = series(code, period);
    crow.innerHTML = changeRow(s, sr, period);
    draw();
  });
  const showAt = clientX => {
    if (!geo) return;
    const svg = box.querySelector('.st-svg'), rect = svg.getBoundingClientRect();
    const x = Math.min(geo.pw, Math.max(0, clientX - rect.left));
    let i = 0, best = Infinity;
    geo.px.forEach((p, k) => { const dd = Math.abs(p - x); if (dd < best) { best = dd; i = k; } });
    const g = svg.querySelector('.st-x');
    g.style.display = '';
    g.querySelector('.xv').setAttribute('x1', geo.px[i]); g.querySelector('.xv').setAttribute('x2', geo.px[i]);
    g.querySelector('.xd').setAttribute('cx', geo.px[i]); g.querySelector('.xd').setAttribute('cy', geo.py[i]);
    const v = hasVol(sr) ? sr.vol[i] : null;
    tip.innerHTML = `<span>${esc(sr.t[i])}</span><b>${price(s, sr.pts[i])}</b>${v != null ? `<span class="v">出来高 ${volText(v)}</span>` : ''}`;
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.left = Math.min(box.clientWidth - w, Math.max(0, geo.px[i] - w / 2)) + 'px';
  };
  const hide = (ms = 0) => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { tip.hidden = true; const g = box.querySelector('.st-x'); if (g) g.style.display = 'none'; }, ms);
  };
  box.addEventListener('pointerdown', e => { clearTimeout(hideTimer); showAt(e.clientX); });
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) { clearTimeout(hideTimer); showAt(e.clientX); } });
  box.addEventListener('pointerleave', () => hide(0));
  box.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') hide(1600); });
  box.addEventListener('pointercancel', () => hide(0));

  /* 関連ニュース: 「もっと見る」で残りを出す/閉じる */
  const more = scr.querySelector('.st-morebtn');
  more?.addEventListener('click', () => {
    const open = more.getAttribute('aria-expanded') !== 'true';
    scr.querySelectorAll('.st-news > li.more').forEach(li => { li.hidden = !open; });
    more.setAttribute('aria-expanded', String(open));
    more.innerHTML = (open ? '閉じる' : `もっと見る(全${more.dataset.n}件)`) + icon('chevd');   // 開いているときは CSS で矢印を上向きに
    more.classList.toggle('open', open);
  });
}

export function render(sub) {
  const raw = sub[0] || '', code = raw.toUpperCase();
  const s = code ? lookup(code) : null;
  if (!s) return notFoundPage(raw);
  /* 前の形の URL(#/stock/<code>/news/<id>)は、その記事の本文へ置き換えて移る。ほかの余分な所は取って、URL を直す */
  const n = sub[1] === 'news' && sub.length === 3 ? ALL_NEWS().find(x => String(x.id) === sub[2]) : null;
  const canon = '#/stock/' + encodeURIComponent(code);
  return {
    key: 'stock/' + code,
    html: page(s, code),
    mount: root => {
      if (n) { location.replace('#/market/news/' + encodeURIComponent(n.id)); return; }
      if (location.hash !== canon) history.replaceState(history.state, '', canon);
      mount(root, s, code);
    },
  };
}
