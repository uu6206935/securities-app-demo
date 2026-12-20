/* market.js — マーケット(下のタブ「マーケット」)
   上のタブ: ウォッチリスト / 指標・指数 / 銘柄検索 / ランキング / 為替 / ニュース / コンテンツ
   URL は #/market/<tab>
     #/market/index/<id>       指標・指数(その指数の詳しい中身を下から出す)
     #/market/search/<語>      銘柄検索(入力欄に語を入れた状態で開く)
     #/market/ranking/<番号>   ランキング(種類の番号。0=値上がり率)
     #/market/fx/<id>          為替(その通貨の詳しい中身を下から出す)
     #/market/news/<id>        ニュースの本文
     #/market/contents/<id>    コンテンツ(その動画の再生シートを下から出す)
     #/market/contents/kabutalk  株talk(AIに質問できるチャット)
   銘柄の値段・前日比・折れ線は stocks.js(銘柄詳細と同じ元)から出す。stocks.js に無い銘柄は data.js の行から作る */
import { tabbar, toptabs, revealTab, spark, icon, esc, toast, fmt, signed, openSheet, goBack, calm } from '../ui.js';
import { INDICES, MARKET_STOCKS, RANKING, FX, NEWS, VIDEO_TABS, VIDEOS } from '../data.js';
import * as STK from '../stocks.js';
import { watchLists, watchCur, setWatchCur, watchCodes, setWatchCodes, renameWatch, toggleInList, watchName } from '../store.js';

const TABS = [
  ['watchlist', 'ウォッチリスト'], ['index', '指標・指数'], ['search', '銘柄検索'], ['ranking', 'ランキング'],
  ['fx', '為替'], ['news', 'ニュース'], ['contents', 'コンテンツ'],
].map(([k, l]) => [k, l, '#/market/' + k]);

const TIME = '11/22 15:15';   // 国内の現在値の時刻(指標・指数と同じ)
const LINE = { red: '#d01c3c', blue: '#2063cc' };   // 帯カードの折れ線の色(参考画像から)
const DAY = '2025/11/22';     // 「きょう」(stocks.js の暦と同じ)

/* ---- 小さな道具 ---- */
const num = s => parseFloat(String(s).replace(/[,\s]/g, ''));
/* '+256.98 (+0.66%)' → { d: 256.98, pct: 0.66 } */
const parseChg = s => {
  const m = String(s).replace(/[,\s]/g, '').match(/^([+-]?[\d.]+)\(([+-]?[\d.]+)%\)$/);
  return m ? { d: +m[1], pct: +m[2] } : { d: 0, pct: 0 };
};
const decOfStr = s => (String(s).split('.')[1] || '').length;
const toneOf = d => (d < 0 ? 'dn' : 'up');
/* ブラウザに覚えさせる(保存できない設定のときは、開いている間だけ覚える) */
const mem = {};
const load = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? def; } catch { return mem[k] ?? def; } };
const save = (k, v) => { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 開いている間だけ */ } };
/* 全角の英数字を半角に、半角カナを全角に、ひらがなをカタカナに、英字を小文字に、空白と記号を除いてそろえて比べる */
const norm = s => String(s).normalize('NFKC')
  .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
  .toLowerCase().replace(/[\s・･.,、。&＆-]/g, '');
const CHECK = '<svg class="ic mk-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const MINUS = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="currentColor"/><path d="M7.5 12h9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>';
const GRIP = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const PLAY = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
const PAUSE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.5h3.4v13H7zM13.6 5.5H17v13h-3.4z" fill="currentColor"/></svg>';
const REPLAY = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.6 9.2A7 7 0 1 1 5 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4.6 4.8v4.8h4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SEND = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.6 19.6 4.4l-4.8 15.2-3.3-6.2z" fill="currentColor"/><path d="m11.5 13.4 3.6-4.2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';
const SHARE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M8 7.6 12 3.8l4 3.8M6.5 10.5H5.6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12.8a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-.9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ---- 銘柄の値段(銘柄検索・ランキング・ウォッチリストで共通) ---- */
const ROW = new Map(MARKET_STOCKS.map(x => [x.code, x]));
/* stocks.js に無い銘柄は、data.js の行から作っておく(銘柄詳細の画面を開いたときも、ここと同じ値・出来高が出るように最初に1度だけ) */
for (const x of MARKET_STOCKS) {
  if (STK.stockData(x.code)) continue;
  const s = STK.deriveStock(x.code, x);
  if (s && s.vol == null && x.vol) { s.vol = x.vol; s.val = Math.round(s.price * x.vol); }
}
const QUOTE = new Map();
/* 一覧・見出しに出す名前。正式な銘柄名は「ＫＤＤＩ」「三菱ＵＦＪ…」のように全角の英数字で、そのまま出すと字の間があいて見えるため、
   英数字と全角の空白だけ半角にする(正式な名前は銘柄詳細の企業情報に出る) */
const dispName = s => String(s).replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\u3000/g, ' ');
/* 一覧に出す形: price '1,110.5' / chg '+7.5(+0.67%)' / tone / p 現在値 / d 前日比 / pct / vol 出来高 / val 売買代金 / stop 'S高' など */
function Q(code) {
  if (QUOTE.has(code)) return QUOTE.get(code);
  const s = STK.stockData(code), q = s && STK.quote(code);
  if (!q) return null;
  const r = ROW.get(code) || {}, { chg, pct } = STK.chgOf(s);
  const v = {
    ...q, name: dispName(q.name), kana: r.kana || '', alias: r.alias || '', us: s.ccy === 'USD', p: s.price, prev: s.prev, d: chg, pct,
    vol: s.vol ?? r.vol ?? null, val: s.val ?? (s.vol ?? r.vol ? Math.round(s.price * (s.vol ?? r.vol)) : null), stop: STK.stopOf(s),
  };
  QUOTE.set(code, v);
  return v;
}
/* 検索・ランキングの対象(data.js の銘柄と、stocks.js にだけある銘柄) */
const CODES = [...new Set([...MARKET_STOCKS.map(x => x.code), ...Object.keys(STK.STOCKS)])].filter(c => Q(c));
/* 当日の値動きの折れ線(銘柄詳細・ホームと同じ形)。場中は「いまの時刻まで」の長さで止める */
const STEPS = { JP: 66, US: 78 };
function stockSpark(code, w, h) {
  const q = Q(code);
  try {
    const it = STK.intraday(code);
    return spark(it.pts, { w, h, color: LINE[q.tone], base: q.prev, span: Math.min(1, (it.pts.length - 1) / STEPS[it.mk]), width: 1.3, pad: 2 });
  } catch { return ''; }
}
const unitOf = q => (q.us ? '<i class="u">米ドル</i>' : '');
const stockHref = code => '#/stock/' + encodeURIComponent(code);

/* 最近チェックした銘柄(どの画面から銘柄詳細を開いても覚える。新しい順に10まで) */
const RECENT_KEY = 'dport.stock.recent.v1';
addEventListener('hashchange', () => {
  const m = location.hash.match(/^#\/stock\/([^/?#]+)/);
  if (!m) return;
  const code = decodeURIComponent(m[1]);
  if (!Q(code)) return;
  save(RECENT_KEY, [code, ...load(RECENT_KEY, []).filter(c => c !== code)].slice(0, 10));
});

/* URL で開いたシートを閉じたとき: アプリの中に戻れる履歴があれば「戻る」で一覧へ(縦の位置もそのまま)、
   URL を直接開いたときなどは一覧の URL に置き換える */
const closeTo = fallback => goBack(fallback);

/* ================================================================
   指標・指数
   ================================================================ */
const IDX = INDICES.map(x => {
  const v = num(x.value), { d, pct } = parseChg(x.chg);
  return { ...x, v, d, pct, prev: Number.isFinite(v) ? +(v - d).toFixed(x.dec ?? 2) : NaN, ok: Number.isFinite(v) };
});
const idxOf = id => IDX.find(x => x.id === id);

/* 参考画像の折れ線をなぞった形(先頭の7つの指数のカード。参考画像ではどれも同じ形)。点線より下から始まり、すぐ上がってギザギザし、
   横幅の半分ほどで終わる。座標は 87×36 の箱の中の px */
const IDX_LINE = [[4.5, 33.3], [11.6, 10.5], [14.8, 14.9], [19.1, 12.4], [22.9, 3.6], [25.4, 6.5], [28.8, 3], [32, 7],
  [35.4, 2], [39.1, 8.6], [42.9, 11.1], [47.3, 12.8], [51, 12.4]];
const IDX_BASE = 27.6;   // 点線の高さ(前日終値)
function idxSpark(x) {
  const color = LINE[x.tone];
  let pts = IDX_LINE, base = IDX_BASE;
  if (!x.ref) {
    /* 参考画像の外の指数は、詳しい画面の当日のチャートを同じ箱に縮めて描く(上げ下げと線の向きが合う) */
    const sr = daySeries(x), vals = [...sr.pts, x.prev], lo = Math.min(...vals), hi = Math.max(...vals);
    const Y = v => 2 + (hi - v) / ((hi - lo) || 1) * 31;
    pts = sr.pts.map((v, i) => [(1.5 + sr.x[i] * 84).toFixed(1), Y(v).toFixed(1)]).filter((_, i, a) => i % 3 === 0 || i === a.length - 1);
    base = +Y(x.prev).toFixed(1);
  }
  return `<svg class="sp" width="87" height="36" viewBox="0 0 87 36" aria-hidden="true">
    <line x1="0.5" x2="86.5" y1="${base}" y2="${base}" stroke="${color}" stroke-width="1" stroke-dasharray="2.8 1.2"/>
    <polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
/* 赤/青の帯カード1枚(指標・指数)。押すと詳しい中身を下から出す。
   利回り(%)・商品先物(ドル)は、ほかの指数と見分けられるよう値に小さく単位を添える */
const unitTag = x => (x.unit ? `<i class="u">${esc(x.unit)}</i>` : '');
const idxCard = x => `<li><a class="gcard ${x.tone} mk-card" href="#/market/index/${x.id}" aria-label="${esc(x.name)} ${esc(x.value)}${esc(x.unit || '')} 前日比${esc(x.chg)}">
    <b class="nm">${esc(x.name)}</b><span class="tm num">${x.time}</span>
    ${idxSpark(x)}
    <b class="vl num">${x.value}${unitTag(x)}</b><span class="ch num">${x.chg}</span>
  </a></li>`;
/* 詳しい画面の見出し(株価指数でない 先物・利回り・商品 は「指標」と呼ぶ) */
const kindOf = x => (x.unit || x.id === 'n225f' ? '指標' : '指数');
const indexBody = () => `<ul class="mk-list mk-ilist">${IDX.map(idxCard).join('')}</ul>
  <p class="mk-note">※国内の指数は東証の取引時間中の値です。海外の指数・商品先物は、それぞれの市場の直近の終値を表示しています。</p>`;

/* ---- チャートの元になる値動き(指数・為替。コードごとに決まった乱数で作るので、開くたびに同じ形) ---- */
const gauss = r => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
/* out[i0]=v0 から out[i1]=v1 までを、でこぼこにつなぐ(対数で考える)。
   lo〜hi(その日の高値・安値)の外へ出た所は、その線で折り返す。
   (でこぼこ全体を小さくして収めると、線が平らな直線や崖のような形になってしまうため) */
function bridge(out, i0, v0, i1, v1, sig, r, lo, hi) {
  const n = i1 - i0;
  out[i0] = v0; out[i1] = v1;
  if (n < 2) return;
  const w = [0];
  for (let k = 1; k <= n; k++) w.push(w[k - 1] + gauss(r) * sig);
  const a = Math.log(v0), b = Math.log(v1), L = lo ? Math.log(lo) : -Infinity, H = hi ? Math.log(hi) : Infinity;
  for (let k = 1; k < n; k++) {
    let z = a + (b - a) * k / n + w[k] - (k / n) * w[n];
    for (let t = 0; t < 4 && (z > H || z < L); t++) z = z > H ? 2 * H - z : 2 * L - z;
    out[i0 + k] = Math.exp(Math.min(H, Math.max(L, z)));
  }
}
/* 取引時間(分)。segs は [始まりの時刻(0:00 からの分), 長さ] の並び。now は現在値の時刻までの分 */
const SESS = {
  jp: { segs: [[540, 150], [750, 180]], now: 315, ticks: [[0, '9:00'], [60, '10:00'], [120, '11:00'], [180, '13:00'], [240, '14:00'], [300, '15:00']],
    hours: '9:00〜11:30、12:30〜15:30' },
  us: { segs: [[1410, 390]], now: 390, ticks: [[30, '0:00'], [150, '2:00'], [270, '4:00'], [390, '6:00']], hours: '23:30〜翌6:00（日本時間。米国の夏時間は1時間早まります）' },
  eu: { segs: [[1020, 510]], now: 510, ticks: [[60, '18:00'], [180, '20:00'], [300, '22:00'], [420, '0:00']], hours: '17:00〜翌1:30（日本時間。夏時間は1時間早まります）' },
  cn: { segs: [[630, 120], [840, 120]], now: 195, ticks: [[30, '11:00'], [90, '12:00'], [150, '14:30'], [210, '15:30']], hours: '10:30〜12:30、14:00〜16:00（日本時間）' },
  hk: { segs: [[630, 150], [840, 180]], now: 225, ticks: [[30, '11:00'], [90, '12:00'], [180, '14:30'], [270, '16:00']], hours: '10:30〜13:00、14:00〜17:00（日本時間）' },
  cmd: { segs: [[1410, 390]], now: 390, ticks: [[30, '0:00'], [150, '2:00'], [270, '4:00'], [390, '6:00']], hours: 'ほぼ24時間（表示は日本時間 23:30〜翌6:00 の値動き）' },
  fx: { segs: [[420, 1440]], now: 495, ticks: [[0, '7:00'], [360, '13:00'], [720, '19:00'], [1080, '1:00'], [1440, '7:00']], hours: '24時間（月曜7:00〜土曜7:00 ごろ。日本時間）' },
};
const sessLen = s => s.segs.reduce((a, [, l]) => a + l, 0);
const clock = m => `${Math.floor((m % 1440) / 60)}:${String(m % 60).padStart(2, '0')}`;
/* 取引の始まりから m 分の時刻(0:00 からの分。日をまたぐと 1440 より大きくなる) */
function sessAbs(s, m) {
  for (const [st, l] of s.segs) { if (m <= l) return st + m; m -= l; }
  const [st, l] = s.segs[s.segs.length - 1];
  return st + l;
}
/* 値の刻み(チャートの値を、その指数・通貨の小数のけたにそろえる) */
const roundTo = (v, dec) => +v.toFixed(dec);

const DAYS = {};   // 当日の値動き(5分ごと)
/* x: { id, v 現在値, prev 前日終値, dec, cdec?(チャートの値のけた。利回りのように刻みが細かいもの), sess, ohlc?, ohlcT?, sig? } */
function daySeries(x) {
  if (DAYS[x.id]) return DAYS[x.id];
  const s = SESS[x.sess], len = sessLen(s), last = Math.round(s.now / 5), r = STK.rng(x.id + ':i');
  const out = new Array(last + 1), cd = x.cdec ?? x.dec;
  const amp = Math.abs(x.v - x.prev) || x.v * .002;
  let [o, h, l] = x.ohlc || [];
  if (o == null) {
    /* 高値・安値を先に決めずに、始値から現在値までを でこぼこにつなぎ、その中のいちばん高い所・低い所を高値・安値にする。
       (先に決めた高値・安値を通るように引くと、その間が直線や崖のようになって不自然なため)
       でこぼこの大きさ R は、始値から現在値までの動きに上乗せする値幅のめやす(前日比の半分〜同じくらい。
       小動きの日も、ふだんの値動きくらいはある)。高値と安値の差は、おおよそ 前日比+R になる */
    o = roundTo(x.prev + (x.v - x.prev) * (r() * .35 - .1), x.dec);
    const R = Math.max(amp * (.5 + r() * .5), x.v * (x.sig ?? .0013) * 2.5) / x.v;
    bridge(out, 0, o, last, x.v, R / (1.25 * Math.sqrt(last)), r);
    for (let k = 0; k <= last; k++) out[k] = roundTo(out[k], cd);
    h = roundTo(Math.max(...out), x.dec); l = roundTo(Math.min(...out), x.dec);
  } else {
    /* 高値・安値が決まっているもの(ニュースの文と合わせた日経平均)は、その2点を通る。
       上げた日は安値が前のほう(寄り付きから間もなく)・高値が後ろのほう、下げた日はその逆。
       高値と安値の間は、取引時間の4分の1以上あける(近すぎると、線が崖のように切り立つ) */
    const up = x.v >= o, pick = (a, b) => a + Math.floor(r() * (b - a + 1));
    const early = () => pick(2, Math.round(last * .35)), late = () => pick(Math.round(last * .6), last - 3);
    /* ohlcT があれば、その時刻に高値・安値をつける(ニュースの「すぐに上昇に転じた」などと合うように) */
    const at5 = m => Math.max(1, Math.min(last - 1, Math.round(m / 5)));
    const kh = x.ohlcT ? at5(x.ohlcT[0]) : up ? late() : early(), kl = x.ohlcT ? at5(x.ohlcT[1]) : up ? early() : late();
    /* でこぼこの大きさは、その日の値幅に合わせる(値幅の割にでこぼこが大きすぎると、高値・安値の所で何度も折り返してしまう) */
    const sig = Math.min(x.sig ?? .0013, Math.max(Math.log(h / l), 1e-4) / (2.2 * Math.sqrt(last)));
    const anchors = new Map([[0, o], [last, x.v], [kh, h], [kl, l]]);
    const keys = [...anchors.keys()].sort((a, b) => a - b);
    for (let j = 0; j + 1 < keys.length; j++) bridge(out, keys[j], anchors.get(keys[j]), keys[j + 1], anchors.get(keys[j + 1]), sig, r, l, h);
    for (let k = 0; k <= last; k++) out[k] = roundTo(Math.min(h, Math.max(l, out[k])), cd);
  }
  /* 夜に始まって日をまたぐ市場(米国・欧州など)は、始まりの日を前の日にする(米国の 11/21 の取引は、日本時間 11/21 23:30〜11/22 6:00) */
  const day0 = x.sess !== 'fx' && s.segs[0][0] + len > 1440 ? PREV_DAY : md(DAY);
  const at = m => { const a = sessAbs(s, m); return `${a >= 1440 ? md(DAY) : day0} ${clock(a)}`; };
  const t = out.map((_, k) => at(k * 5));
  return (DAYS[x.id] = {
    pts: out, x: out.map((_, k) => k * 5 / len), t, ticks: s.ticks.map(([m, lb]) => [m / len, lb]),
    base: x.prev, from: x.prev, ohlc: [o, h, l], range: `${t[0]}〜${t[last]}`,
  });
}
const md = ymd => ymd.split('/').slice(1).join('/');
const PREV_DAY = '11/21';   // 前の取引日(米国・欧州の取引が始まった日)
/* 日ごとの終値(1年と少し)。暦は stocks.js と同じ(日本の祝日・米国の休場日を除く) */
const DAILY = {};
function dailySeries(x) {
  if (DAILY[x.id]) return DAILY[x.id];
  const mk = x.sess === 'us' || x.sess === 'cmd' || x.sess === 'eu' ? 'US' : 'JP';
  const cal = STK.calendar(mk).slice(-262), N = cal.length, r = STK.rng(x.id + ':d'), sig = (x.sig ?? .0013) * 7;
  /* 1年前・半年前の値は、指数ごとに決まった幅で上下させる(右肩上がりばかりにならないように) */
  const y1 = x.v * (1 + (r() - .42) * .34), h1 = x.v * (1 + (r() - .45) * .16), out = new Array(N);
  const iH = N - 125;
  bridge(out, 0, y1, iH, h1, sig, r);
  bridge(out, iH, h1, N - 2, x.prev, sig, r);
  out[N - 1] = x.v;
  return (DAILY[x.id] = { cal, close: out.map(v => roundTo(v, x.cdec ?? x.dec)) });
}
const PERIODS = [['1d', '1日'], ['1w', '1週'], ['1m', '1ヶ月'], ['6m', '6ヶ月'], ['1y', '1年']];
const dmd = d => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
function periodSeries(x, p) {
  if (p === '1d') return daySeries(x);
  const { cal, close } = dailySeries(x), N = cal.length;
  if (p === '1w') {
    /* 直近5日。前の4日は1日を8つに区切って、当日は当日の値動きから取り出す */
    const r = STK.rng(x.id + ':w'), pts = [], xs = [], t = [], ticks = [];
    const day = daySeries(x), per = 8;
    for (let j = 0; j < 5; j++) {
      const di = N - 5 + j, d = cal[di];
      ticks.push([j / 5, dmd(d)]);
      let seg;
      if (j < 4) {
        seg = new Array(per + 1);
        bridge(seg, 0, close[di - 1], per, close[di], (x.sig ?? .0013) * 2, r);
        seg = seg.map(v => roundTo(v, x.cdec ?? x.dec));
      } else {
        const step = Math.max(1, Math.round((day.pts.length - 1) / per));
        seg = day.pts.filter((_, k) => k % step === 0);
        if ((day.pts.length - 1) % step) seg.push(day.pts[day.pts.length - 1]);
      }
      seg.forEach((v, k) => { pts.push(v); xs.push((j + k / (seg.length - 1 || 1) * (j < 4 ? 1 : day.x[day.x.length - 1])) / 5); t.push(dmd(d)); });
    }
    return { pts, x: xs, t, ticks, base: null, from: close[N - 6], range: `${dmd(cal[N - 5])}〜${dmd(cal[N - 1])}` };
  }
  const n = { '1m': 21, '6m': 124, '1y': 246 }[p], i0 = N - 1 - n, idx = [];
  for (let i = i0; i < N; i++) idx.push(i);
  const ticks = [];
  idx.forEach((i, k) => {
    const d = cal[i], pv = k ? cal[idx[k - 1]] : null, xk = k / (idx.length - 1);
    if (!pv) return;
    if (p === '1m' && d.getUTCDay() < pv.getUTCDay()) ticks.push([xk, dmd(d)]);
    if (p === '6m' && d.getUTCMonth() !== pv.getUTCMonth()) ticks.push([xk, `${d.getUTCMonth() + 1}月`]);
    if (p === '1y' && d.getUTCMonth() !== pv.getUTCMonth() && d.getUTCMonth() % 3 === 0) ticks.push([xk, `${d.getUTCMonth() + 1}月`]);
  });
  const ymd = d => `${d.getUTCFullYear()}/${dmd(d)}`;
  return { pts: idx.map(i => close[i]), x: idx.map((_, k) => k / (idx.length - 1)), t: idx.map(i => ymd(cal[i])), ticks, base: null,
    from: close[i0], range: `${ymd(cal[i0])}〜${ymd(cal[N - 1])}` };
}

/* ---- 折れ線のチャート(詳しい画面。幅は入れ物に合わせて描き直す) ----
   sr: { pts, x(0〜1), t(押したときの日時), ticks, base(点線。前日の値), from(比べる元), range }
   押している所の値を上の .mk-cx に出す(指で横になぞれる。縦に動かすと画面がずれる) */
function niceStep(v) {
  const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e;
}
function drawChart(box, sr, dec, unit = '') {
  const W = Math.max(240, Math.round(box.clientWidth)), H = 172, R = 48, T = 10, B = H - 22, PW = W - R - 4;
  const vals = sr.base != null ? [...sr.pts, sr.base] : sr.pts;
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * .1 || Math.abs(hi) * .002 || 1;
  lo -= pad; hi += pad;
  const step = niceStep((hi - lo) / 4), sd = Math.max(0, Math.min(dec, -Math.floor(Math.log10(step) + 1e-9)));
  const X = x => (x * PW).toFixed(1), Y = v => (T + (hi - v) / (hi - lo) * (B - T)).toFixed(1);
  const lastV = sr.pts[sr.pts.length - 1], tone = lastV >= (sr.from ?? sr.pts[0]) ? 'up' : 'dn';
  const color = tone === 'up' ? 'var(--up)' : '#1d5fc9';
  let grid = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    grid += `<line x1="0" x2="${PW}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${W - 2}" y="${(+Y(v) + 3.5).toFixed(1)}" class="yl">${fmt(v, sd)}</text>`;
  }
  const d = sr.pts.map((v, i) => `${i ? 'L' : 'M'}${X(sr.x[i])} ${Y(v)}`).join('');
  const lx = X(sr.x[sr.x.length - 1]);
  const gid = 'mkg' + Math.random().toString(36).slice(2, 7);
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="mk-ch ${tone}" role="img" aria-label="${esc(sr.range)}の値動きのチャート">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".16"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${grid}
    ${sr.ticks.map(([x, l]) => `<line x1="${X(x)}" x2="${X(x)}" y1="${T}" y2="${B}" class="g v"/><text x="${X(x)}" y="${H - 6}" class="xl">${esc(l)}</text>`).join('')}
    <line x1="0" x2="${PW}" y1="${B}" y2="${B}" class="ax"/>
    ${sr.base != null ? `<line x1="0" x2="${PW}" y1="${Y(sr.base)}" y2="${Y(sr.base)}" class="bs" stroke="${color}"/>` : ''}
    <path d="${d}L${lx} ${B}L${X(sr.x[0])} ${B}Z" fill="url(#${gid})"/>
    <path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${lx}" cy="${Y(lastV)}" r="3" fill="${color}" class="end"/>
    <g class="cx" hidden><line y1="${T}" y2="${B}" class="cl"/><circle r="4" fill="#fff" stroke="${color}" stroke-width="2"/></g>
  </svg>`;
  /* なぞったところの値 */
  const svg = box.firstElementChild, g = svg.querySelector('.cx'), out = box.parentNode.querySelector('.mk-cx');
  const base = sr.from ?? sr.pts[0];
  const show = e => {
    const rc = svg.getBoundingClientRect(), px = (e.clientX - rc.left) / PW;
    let k = 0, best = 9;
    sr.x.forEach((xv, i) => { const dd = Math.abs(xv - px); if (dd < best) { best = dd; k = i; } });
    const v = sr.pts[k], dv = v - base, pc = base ? dv / base * 100 : 0;
    g.hidden = false;
    g.querySelector('line').setAttribute('x1', X(sr.x[k])); g.querySelector('line').setAttribute('x2', X(sr.x[k]));
    g.querySelector('circle').setAttribute('cx', X(sr.x[k])); g.querySelector('circle').setAttribute('cy', Y(v));
    out.innerHTML = `<span class="t num">${esc(sr.t[k])}</span><b class="num">${fmt(v, dec)}${unit}</b><span class="num ${toneOf(dv)}">${signed(dv, dec)}(${signed(pc, 2)}%)</span>`;
  };
  const hide = () => { g.hidden = true; out.innerHTML = `<span class="t num">${esc(sr.range)}</span>`; };
  hide();
  svg.addEventListener('pointerdown', e => { try { svg.setPointerCapture(e.pointerId); } catch { /* なぞる間も値を出す */ } show(e); });
  svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) show(e); });
  svg.addEventListener('pointerup', hide);
  svg.addEventListener('pointercancel', hide);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
}
/* チャートと期間の札。期間を選ぶと描き直し、下の4本値の表も入れ替える */
function chartBlock(cls) {
  return `<div class="mk-chart ${cls}">
    <div class="mk-seg" role="tablist" aria-label="チャートの期間">${PERIODS.map(([k, l], i) =>
      `<button type="button" role="tab" data-p="${k}" class="${i ? '' : 'on'}" aria-selected="${!i}">${l}</button>`).join('')}</div>
    <p class="mk-cx" aria-live="polite"></p>
    <div class="mk-cv"></div>
  </div>`;
}
function mountChart(el, getSeries, dec, unit, onPeriod) {
  const cv = el.querySelector('.mk-cv');
  let p = '1d';
  const draw = () => { drawChart(cv, getSeries(p), dec, unit); onPeriod?.(p); };
  el.querySelector('.mk-seg').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b || b.dataset.p === p) return;
    p = b.dataset.p;
    el.querySelectorAll('[data-p]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    draw();
  });
  draw();
  /* 幅が変わったら(画面を回したときなど)描き直す */
  let w = cv.clientWidth;
  const ro = new ResizeObserver(() => { if (Math.abs(cv.clientWidth - w) > 2) { w = cv.clientWidth; draw(); } });
  ro.observe(cv);
  return () => ro.disconnect();
}
/* 4本値の表(1日は 始値・高値・安値・前日終値、ほかの期間は 期間の始め・高値・安値・騰落率) */
function ohlcRows(sr, p, dec, prev) {
  const hiV = Math.max(...sr.pts), loV = Math.min(...sr.pts), first = sr.pts[0], last = sr.pts[sr.pts.length - 1];
  if (p === '1d') {
    const [o, h, l] = sr.ohlc || [first, hiV, loV];
    return [['始値', fmt(o, dec)], ['高値', fmt(h, dec)], ['安値', fmt(l, dec)], ['前日終値', fmt(prev, dec)]];
  }
  const base = sr.from ?? first, pc = (last - base) / base * 100;
  const name = PERIODS.find(x => x[0] === p)[1];
  return [[`${name}前`, fmt(base, dec)], ['期間の高値', fmt(hiV, dec)], ['期間の安値', fmt(loV, dec)],
    ['騰落率', `<span class="${toneOf(pc)}">${signed(pc, 2)}%</span>`]];
}
const ohlcHtml = rows => rows.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('');

/* 関連ニュース(その指数・通貨に結びつけた記事と、見出しに名前が出てくる記事) */
const IDX_WORDS = { n225: ['日経平均'], topix: ['TOPIX'], dji: ['ダウ', 'NY株式'], spx: ['S&P'], ixic: ['ナスダック'], sox: ['半導体'],
  dax: ['DAX', '欧州株'], ftse: ['FTSE', '欧州株'], us10y: ['米長期金利', '米国債'], n225f: ['日経平均先物'], g250: ['グロース'],
  usdjpy: ['円相場', 'ドル', '外為'], eurjpy: ['ユーロ'], eurusd: ['ユーロ'] };
function relNews(id, list, n = 3) {
  const words = IDX_WORDS[id] || [];
  return ALL_NEWS.filter(a => (a[list] || []).includes(id) || words.some(w => a.title.includes(w))).slice(0, n);
}
const newsMini = a => `<li><a class="mk-nmini" href="#/market/news/${esc(a.id)}"><span class="tm num">${esc(shortTime(a.time))}</span><b>${esc(a.title)}</b>${icon('chevr')}</a></li>`;

function indexSheet(x) {
  const t = toneOf(x.d);
  const rel = relNews(x.id, 'idx');
  return `<div class="mk-dt" id="mk-dt">
    <div class="mk-dt-hd"><h2 id="mk-dt-h">${esc(x.name)}</h2><span class="tm num">${x.time}</span></div>
    <p class="mk-dt-px"><b class="num">${x.value}${x.unit ? `<small>${esc(x.unit)}</small>` : ''}</b><span class="num ${t}">${x.chg}</span></p>
    ${x.ok ? chartBlock('mk-ich') : `<div class="mk-nochart">${icon('info')}<p>この指数は、配信元からの値の受け取りが遅れているため、現在値とチャートを表示できません。しばらくしてから、もう一度ご確認ください。</p></div>`}
    <dl class="mk-ohlc">${x.ok ? '' : ohlcHtml([['始値', '--'], ['高値', '--'], ['安値', '--'], ['前日終値', '--']])}</dl>
    <h3 class="mk-dt-h3">この${kindOf(x)}について</h3>
    <p class="mk-dt-p">${esc(x.about)}</p>
    <dl class="mk-dt-dl"><div><dt>取引時間</dt><dd>${esc(SESS[x.sess].hours)}</dd></div></dl>
    ${rel.length ? `<h3 class="mk-dt-h3">関連ニュース</h3><ul class="mk-nminis">${rel.map(newsMini).join('')}</ul>` : ''}
    <div class="mk-dt-ft"><button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>
  </div>`;
}

/* ================================================================
   ウォッチリスト
   ================================================================ */
let editing = false;   // 編集中か(画面を開き直したら、編集はやめる)
const MAX_WATCH = 50;  // 1つのリストに登録できる数

function watchCard(code) {
  const q = Q(code);
  if (!q) return '';
  return `<li><a class="gcard ${q.tone} mk-card mk-wcard" href="${stockHref(code)}">
    <b class="nm">${esc(q.name)}</b><span class="cd num">${esc(code)}　${esc(q.market)}</span>
    <span class="sp">${stockSpark(code, 84, 26)}</span>
    <span class="tm num">${q.time}</span>
    <b class="vl num">${q.price}${unitOf(q)}</b><span class="ch num">${q.chg}</span>
  </a></li>`;
}
function editRow(code) {
  const q = Q(code);
  if (!q) return '';
  return `<li class="mk-erow" data-code="${esc(code)}">
    <button type="button" class="mk-del" aria-label="${esc(q.name)}を削除" aria-expanded="false">${MINUS}</button>
    <span class="l"><b class="nm">${esc(q.name)}</b><span class="cd num">${esc(code)}　${esc(q.market)}</span></span>
    <button type="button" class="mk-delok">削除</button>
    <button type="button" class="mk-grip" aria-label="${esc(q.name)}を並べ替え（上下の矢印キーで動かせます）">${GRIP}</button>
  </li>`;
}
function watchInner() {
  const i = watchCur(), codes = watchCodes(i).filter(c => Q(c)), name = watchName(i);
  const bar = `<div class="mk-bar mk-wbar">
      <button type="button" class="mk-sel" data-act="lists" aria-haspopup="dialog"${editing ? ' disabled' : ''}><span>${esc(name)}</span>${icon('chevd')}</button>
      <span class="mk-cnt"><span class="num">${codes.length}</span>銘柄</span>
      <button type="button" class="mk-edit${editing ? ' on' : ''}" data-act="edit">${editing ? '完了' : '編集'}</button>
    </div>`;
  if (editing) {
    return `${bar}
      <label class="mk-wname"><span>リスト名</span><input type="text" maxlength="20" value="${esc(name)}" enterkeyhint="done" autocomplete="off"></label>
      ${codes.length ? `<ul class="mk-elist">${codes.map(editRow).join('')}</ul>
      <p class="mk-ehint">${GRIP}を上下に動かすと並べ替えられます。${MINUS}で削除します。</p>` : '<p class="mk-none">削除できる銘柄はありません。</p>'}`;
  }
  return `${bar}
    ${codes.length ? `<ul class="mk-list mk-wlist">${codes.map(watchCard).join('')}</ul>` : `<div class="mk-empty">
      <span class="ic-wrap">${icon('star')}</span>
      <p class="t">このリストには、まだ銘柄が登録されていません</p>
      <p class="s">銘柄検索で☆を押すと、このリストに追加できます。</p>
    </div>`}
    <div class="mk-foot"><a class="btn btn-white mk-add" href="#/market/search">${icon('plus')}銘柄を追加</a></div>
    <p class="mk-note">※国内株式は 11/22 15:15 時点の値、米国株式は前営業日の終値（米ドル建て）を表示しています。</p>`;
}
const watchBody = () => `<div class="mk-wbox">${watchInner()}</div>`;

function mountWatch(scr) {
  const box = scr.querySelector('.mk-wbox');
  const redraw = focusSel => {
    box.innerHTML = watchInner();
    if (focusSel) box.querySelector(focusSel)?.focus({ preventScroll: true });
  };
  box.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'edit') { editing = !editing; redraw(editing ? '' : '[data-act="edit"]'); return; }
    if (act === 'lists') { pickList(redraw); return; }
    /* 削除の確認(⊖を押すと右に「削除」が出る。もう一度押すか、ほかの所を押すとやめる) */
    const del = e.target.closest('.mk-del');
    const rowOpen = box.querySelector('.mk-erow.open');
    if (del) {
      const li = del.closest('li'), open = !li.classList.contains('open');
      rowOpen?.classList.remove('open'); rowOpen?.querySelector('.mk-del').setAttribute('aria-expanded', 'false');
      li.classList.toggle('open', open); del.setAttribute('aria-expanded', String(open));
      if (open) li.querySelector('.mk-delok').focus({ preventScroll: true });
      return;
    }
    const ok = e.target.closest('.mk-delok');
    if (ok) {
      const li = ok.closest('li'), code = li.dataset.code, i = watchCur();
      setWatchCodes(i, watchCodes(i).filter(c => c !== code));
      toast(`${Q(code).name}を「${watchName(i)}」から削除しました`);
      li.classList.add('gone');
      setTimeout(() => redraw(), calm() ? 0 : 180);
      return;
    }
    if (rowOpen && !e.target.closest('.mk-erow.open')) { rowOpen.classList.remove('open'); rowOpen.querySelector('.mk-del').setAttribute('aria-expanded', 'false'); }
  });
  /* リスト名(空にしたら元の名前に戻す) */
  box.addEventListener('change', e => {
    const inp = e.target.closest('.mk-wname input'); if (!inp) return;
    const v = inp.value.trim().slice(0, 20), i = watchCur();
    if (!v) { inp.value = watchName(i); return; }
    if (v !== watchName(i)) { renameWatch(i, v); box.querySelector('.mk-sel span').textContent = v; toast('リスト名を変更しました'); }
  });
  box.addEventListener('keydown', e => {
    const inp = e.target.closest('.mk-wname input');
    if (inp && e.key === 'Enter' && !e.isComposing) { inp.blur(); return; }
    /* 並べ替えの持ち手は、上下の矢印キーでも動かせる */
    const g = e.target.closest('.mk-grip');
    if (g && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const code = g.closest('li').dataset.code, i = watchCur(), list = [...watchCodes(i)], k = list.indexOf(code), to = k + (e.key === 'ArrowUp' ? -1 : 1);
      if (to < 0 || to >= list.length) return;
      list.splice(k, 1); list.splice(to, 0, code);
      setWatchCodes(i, list);
      redraw(`.mk-erow[data-code="${CSS.escape(code)}"] .mk-grip`);
    }
  });
  /* 持ち手を押したまま上下に動かして並べ替える(指でもマウスでも) */
  box.addEventListener('pointerdown', e => {
    const g = e.target.closest('.mk-grip'); if (!g || e.button > 0) return;
    e.preventDefault();
    const li = g.closest('li'), ul = li.parentNode, items = [...ul.children], from = items.indexOf(li);
    const h = li.getBoundingClientRect().height, y0 = e.clientY, n = items.length;
    let to = from;
    try { g.setPointerCapture(e.pointerId); } catch { /* 指を離すまで、持ち手で動きを受け取る(できない環境でも動かせる) */ }
    li.classList.add('drag'); ul.classList.add('dragging');
    const move = ev => {
      const dy = Math.max(-from * h - 8, Math.min((n - 1 - from) * h + 8, ev.clientY - y0));
      li.style.transform = `translateY(${dy}px)`;
      to = Math.max(0, Math.min(n - 1, from + Math.round(dy / h)));
      items.forEach((x, k) => {
        if (x === li) return;
        const s = from < to && k > from && k <= to ? -h : from > to && k < from && k >= to ? h : 0;
        x.style.transform = s ? `translateY(${s}px)` : '';
      });
    };
    const up = () => {
      g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      items.forEach(x => { x.style.transform = ''; });
      li.classList.remove('drag'); ul.classList.remove('dragging');
      if (to !== from) {
        const i = watchCur(), list = [...watchCodes(i)], [c] = list.splice(from, 1);
        list.splice(to, 0, c);
        setWatchCodes(i, list);
        redraw();
      }
    };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  });
}
/* リストを選ぶシート */
function pickList(redraw) {
  const cur = watchCur();
  const sheet = openSheet({
    cls: 'mk-pick', labelledby: 'mk-pick-h',
    html: `<h2 class="mk-pick-hd" id="mk-pick-h">ウォッチリストを選ぶ</h2>
      <ul class="mk-pick-list" role="listbox" aria-labelledby="mk-pick-h">${watchLists().map((l, i) => `<li><button type="button" role="option" data-i="${i}" aria-selected="${i === cur}" class="${i === cur ? 'on' : ''}">
        <span class="nm">${esc(l.name)}</span><span class="n num">${l.codes.length}銘柄</span>${i === cur ? CHECK : ''}</button></li>`).join('')}</ul>
      <p class="mk-pick-note">リスト名の変更・並べ替え・削除は「編集」からできます。</p>
      <div class="mk-pick-ft"><button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>`,
  });
  sheet.el.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => {
    setWatchCur(+b.dataset.i);
    sheet.close('ok');
    redraw();
    document.querySelector('.mk-body')?.scrollTo({ top: 0 });
  }));
}

/* ================================================================
   銘柄検索
   ================================================================ */
const KEYWORDS = ['トヨタ', 'ソフトバンク', '半導体', '8601', 'エヌビディア', '三菱'];
/* 「半導体」のように業種の言葉で探したとき用の、ひもづけ */
const THEMES = { '半導体': ['8035', '6857', '6920', '6146', '4063', '6526', '6723', 'NVDA', 'AVGO'], '銀行': ['8306', '8316', '8411'],
  'メガバンク': ['8306', '8316', '8411'], '商社': ['8058', '8001'], '防衛': ['7011', '7012', '7013'], '米国株': ['AAPL', 'NVDA', 'MSFT', 'AMZN', 'GOOGL', 'TSLA', 'META', 'AVGO'],
  '宇宙': ['186A', '9348', '5595'], '自動車': ['7203', '7267', '6902'], 'ai': ['9984', '4488', '2158', '4011', 'NVDA', 'MSFT'] };
const RQ_KEY = 'dport.search.recent.v1';
/* 探す。コードが一致 → コードの頭が一致 → 名前・読みの頭が一致 → 名前・読み・略称のどこかに含む の順に並べる */
function findStocks(q) {
  const k = norm(q);
  if (!k) return [];
  const theme = THEMES[k] || [];
  const scored = [];
  for (const c of CODES) {
    const x = Q(c), cd = norm(c), nm = norm(x.name), kn = norm(x.kana), al = norm(x.alias);
    let s = 0;
    if (cd === k) s = 100;
    else if (cd.startsWith(k)) s = 80;
    else if (nm.startsWith(k) || kn.startsWith(k)) s = 60;
    else if (nm.includes(k) || kn.includes(k) || al.includes(k)) s = 40;
    else if (theme.includes(c)) s = 20;
    if (s) scored.push([s, c]);
  }
  return scored.sort((a, b) => b[0] - a[0] || CODES.indexOf(a[1]) - CODES.indexOf(b[1])).map(([, c]) => c);
}
/* 名前の中で、入れた語に当たる所を太く(読みや略称で当たったときは何もしない) */
function mark(name, q) {
  const k = String(q).trim();
  if (!k) return esc(name);
  const nn = name.normalize('NFKC').toLowerCase(), kk = k.normalize('NFKC').toLowerCase();
  const i = nn.indexOf(kk);
  if (i < 0 || nn.length !== name.length) return esc(name);
  return esc(name.slice(0, i)) + '<mark>' + esc(name.slice(i, i + kk.length)) + '</mark>' + esc(name.slice(i + kk.length));
}
/* 市場の短い呼び方(幅の狭い画面で、市場名が「東証スタンダ…」と切れないように) */
const MKT_SHORT = { '東証プライム': '東証P', '東証スタンダード': '東証S', '東証グロース': '東証G' };
const mktHtml = m => (MKT_SHORT[m] ? `<span class="mf">${esc(m)}</span><span class="ma">${MKT_SHORT[m]}</span>` : esc(m));
/* 一覧の1行(銘柄検索・ランキングで共通)。rank は順位、sub は右下の小さな数字(売買代金など)、star は☆の押しボタンを付けるか。
   1行目は 銘柄名と現在値、2行目は コード・市場と前日比。行ごとに幅を分けるので、2行目の「S高」と前日比が長くても、
   1行目の銘柄名は現在値の幅だけ避ければよい */
function stockRow(code, { rank, sub, star, q = '' } = {}) {
  const x = Q(code);
  if (!x) return '';
  const inList = star && watchCodes().includes(code);
  return `<li class="mk-li"><a class="mk-row" href="${stockHref(code)}">
    ${rank ? `<span class="rk num${rank <= 3 ? ' top' : ''}">${rank}</span>` : ''}
    <span class="m">
      <span class="ln"><b class="nm">${mark(x.name, q)}</b><b class="pr num">${x.price}${unitOf(x)}</b></span>
      <span class="ln"><span class="cd num">${esc(code)}　${mktHtml(x.market)}</span><span class="ch num ${toneOf(x.d)}">${x.stop ? `<i class="st ${x.stop === 'S高' ? 'up' : 'dn'}">${x.stop}</i>` : ''}${x.chg}</span></span>
      ${sub ? `<span class="ln sbl"><span class="sb num">${sub}</span></span>` : ''}
    </span>
  </a>${star ? `<button type="button" class="mk-star${inList ? ' on' : ''}" data-star="${esc(code)}" aria-pressed="${!!inList}" aria-label="${esc(x.name)}を「${esc(watchName())}」に${inList ? '登録済み' : '追加'}">${icon(inList ? 'star-f' : 'star')}</button>` : ''}</li>`;
}
function searchResult(q) {
  if (!norm(q)) {
    const recentQ = load(RQ_KEY, []);
    const viewed = load(RECENT_KEY, []).filter(c => Q(c));
    /* 見たことのある銘柄がまだ無いときは、売買代金の多い国内株を「注目の銘柄」として出す */
    const hot = viewed.length ? viewed : CODES.filter(c => !Q(c).us).sort((a, b) => Q(b).val - Q(a).val).slice(0, 10);
    return `<h2 class="mk-h">よく検索されるキーワード</h2>
      <div class="mk-kw">${KEYWORDS.map(k => `<button type="button" class="pill gray" data-kw="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      ${recentQ.length ? `<div class="mk-hrow"><h2 class="mk-h">最近の検索</h2><button type="button" class="mk-clrall" data-act="clr-q">すべて削除</button></div>
      <ul class="mk-rq">${recentQ.map(k => `<li><button type="button" class="q" data-kw="${esc(k)}">${icon('clock')}<span>${esc(k)}</span></button><button type="button" class="x" data-rmq="${esc(k)}" aria-label="「${esc(k)}」を履歴から削除">${icon('close')}</button></li>`).join('')}</ul>` : ''}
      <div class="mk-hrow"><h2 class="mk-h">${viewed.length ? '最近チェックした銘柄' : '注目の銘柄（売買代金の上位）'}</h2>${viewed.length ? '<button type="button" class="mk-clrall" data-act="clr-v">すべて削除</button>' : ''}</div>
      <ul class="mk-rows">${hot.map(c => stockRow(c, { star: true })).join('')}</ul>`;
  }
  const hit = findStocks(q);
  return `<h2 class="mk-h">検索結果 <span class="num">${hit.length}</span>件</h2>` + (hit.length
    ? `<ul class="mk-rows">${hit.slice(0, 50).map(c => stockRow(c, { star: true, q })).join('')}</ul>
      <p class="mk-note">☆を押すと「${esc(watchName())}」に追加します。</p>`
    : `<div class="mk-none"><p>「${esc(q)}」に当てはまる銘柄が見つかりませんでした。</p>
      <p class="s">銘柄名の一部・読み（ひらがな・カタカナ）・銘柄コードで探せます。米国株はティッカー（AAPL など）でも探せます。</p>
      <div class="mk-kw mk-kw-c">${['トヨタ', '9984', 'AAPL', '半導体'].map(k => `<button type="button" class="pill gray" data-kw="${esc(k)}">${esc(k)}</button>`).join('')}</div></div>`);
}
const searchBody = q => `
  <div class="mk-sform" role="search">
    <label class="mk-sbox">${icon('search')}
      <input type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="銘柄名・コードを入力" value="${esc(q)}" aria-label="銘柄名・コード">
      <button type="button" class="mk-clr" aria-label="入力を消す"${norm(q) ? '' : ' hidden'}>${icon('close')}</button>
    </label>
  </div>
  <div class="mk-sres">${searchResult(q)}</div>`;

/* 入力に合わせて候補を出し直す(URL も書き換えて、開き直しても同じ語が残るようにする) */
function mountSearch(scr) {
  const inp = scr.querySelector('.mk-sbox input'), res = scr.querySelector('.mk-sres'), clr = scr.querySelector('.mk-clr');
  const update = () => {
    const q = inp.value, has = !!norm(q);   // 空白だけのときは、何も入れていないのと同じ扱い
    res.innerHTML = searchResult(q);
    clr.hidden = !has;
    history.replaceState(null, '', '#/market/search' + (has ? '/' + encodeURIComponent(q.trim()) : ''));
  };
  /* 探した語を「最近の検索」に覚える(Enter を押した・候補を開いた・札を押したとき) */
  const remember = () => {
    const k = inp.value.trim();
    if (!norm(k)) return;
    save(RQ_KEY, [k, ...load(RQ_KEY, []).filter(x => x !== k)].slice(0, 8));
  };
  inp.addEventListener('input', update);
  /* Enter で検索を終えてキーボードを閉じる(日本語の変換を確定する Enter では閉じない) */
  inp.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') { remember(); inp.blur(); }
  });
  /* 選択中の「銘柄検索」タブを押しても、入力を消して開き直さない */
  scr.querySelector('.toptabs a.on')?.addEventListener('click', e => e.preventDefault());
  clr.addEventListener('click', () => { inp.value = ''; update(); inp.focus(); });
  res.addEventListener('click', e => {
    const k = e.target.closest('[data-kw]');
    if (k) { inp.value = k.dataset.kw; update(); remember(); return; }
    const rm = e.target.closest('[data-rmq]');
    if (rm) { save(RQ_KEY, load(RQ_KEY, []).filter(x => x !== rm.dataset.rmq)); update(); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'clr-q') { save(RQ_KEY, []); update(); toast('検索の履歴を削除しました'); return; }
    if (act === 'clr-v') { save(RECENT_KEY, []); update(); toast('最近チェックした銘柄の履歴を削除しました'); return; }
    const st = e.target.closest('[data-star]');
    if (st) {
      const code = st.dataset.star, i = watchCur();
      if (!watchCodes(i).includes(code) && watchCodes(i).length >= MAX_WATCH) { toast(`1つのリストに登録できるのは${MAX_WATCH}銘柄までです`); return; }
      const added = toggleInList(code, i), nm = watchName(i);
      st.classList.toggle('on', added); st.setAttribute('aria-pressed', String(added));
      st.innerHTML = icon(added ? 'star-f' : 'star');
      st.setAttribute('aria-label', `${Q(code).name}を「${nm}」に${added ? '登録済み' : '追加'}`);
      if (added && !calm()) st.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 260 });
      toast(added ? `「${nm}」に追加しました` : `「${nm}」から外しました`);
      return;
    }
    if (e.target.closest('.mk-row')) remember();
  });
}

/* ================================================================
   ランキング
   ================================================================ */
const MKT_KEY = 'dport.rank.market.v1';
let rankMkt = load(MKT_KEY, 0);
const oku = v => (v >= 1e8 ? `${fmt(v / 1e8)}億円` : `${fmt(v / 1e4)}万円`);
/* 1億株以上は「1億8,600万株」のように億と万で書く */
const man = v => (v >= 1e8 ? `${Math.floor(v / 1e8)}億${Math.round(v % 1e8 / 1e4) ? `${fmt(Math.round(v % 1e8 / 1e4))}万` : ''}株`
  : v >= 1e4 ? `${fmt(v / 1e4)}万株` : `${fmt(v)}株`);
/* 種類と市場で並べ替えた上位10銘柄(値上がり率は上がった銘柄だけ、値下がり率は下がった銘柄だけ) */
function rankList(kind, mi) {
  const mk = RANKING.markets[mi];
  let xs = CODES.filter(c => !Q(c).us && (mi === 0 || Q(c).market === mk));
  if (kind === 0) xs = xs.filter(c => Q(c).pct > 0).sort((a, b) => Q(b).pct - Q(a).pct);
  if (kind === 1) xs = xs.filter(c => Q(c).pct < 0).sort((a, b) => Q(a).pct - Q(b).pct);
  if (kind === 2) xs = xs.filter(c => Q(c).val).sort((a, b) => Q(b).val - Q(a).val);
  if (kind === 3) xs = xs.filter(c => Q(c).vol).sort((a, b) => Q(b).vol - Q(a).vol);
  return xs.slice(0, 10);
}
const rankRows = n => rankList(n, rankMkt).map((c, i) => stockRow(c, {
  rank: i + 1, sub: n === 2 ? `売買代金 ${oku(Q(c).val)}` : n === 3 ? `出来高 ${man(Q(c).vol)}` : '',
})).join('');
const rankBody = n => `
  <div class="mk-chips" role="tablist" aria-label="ランキングの種類">${RANKING.kinds.map((k, i) =>
    `<a href="#/market/ranking/${i}" role="tab" class="${i === n ? 'on' : ''}" aria-selected="${i === n}">${esc(k)}</a>`).join('')}</div>
  <div class="mk-bar">
    <button type="button" class="mk-sel" data-act="mkt" aria-haspopup="dialog"><span>${esc(RANKING.markets[rankMkt])}</span>${icon('chevd')}</button>
    <span class="mk-asof num">${TIME} 現在</span>
  </div>
  <ol class="mk-rows mk-rank" aria-label="${esc(RANKING.markets[rankMkt])}の${esc(RANKING.kinds[n])}ランキング">${rankRows(n)}</ol>
  <p class="mk-note">※上位10銘柄を表示しています。売買代金・出来高は、当日のこの時刻までの合計です。「S高」「S安」は、値幅制限の上限（ストップ高）・下限（ストップ安）に達した銘柄です。</p>`;

function mountRanking(scr, sub) {
  const n = rankNo(sub[1]);
  if (sub[1] !== undefined && sub[1] !== String(n)) history.replaceState(null, '', '#/market/ranking/' + n);
  revealChip(scr.querySelector('.mk-chips'));
  scr.querySelector('[data-act="mkt"]').addEventListener('click', () => {
    const sheet = openSheet({
      cls: 'mk-pick', labelledby: 'mk-pick-h',
      html: `<h2 class="mk-pick-hd" id="mk-pick-h">市場を選ぶ</h2>
        <ul class="mk-pick-list" role="listbox" aria-labelledby="mk-pick-h">${RANKING.markets.map((m, i) => `<li><button type="button" role="option" data-i="${i}" aria-selected="${i === rankMkt}" class="${i === rankMkt ? 'on' : ''}">
          <span class="nm">${esc(m)}</span>${i === rankMkt ? CHECK : ''}</button></li>`).join('')}</ul>
        <div class="mk-pick-ft"><button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>`,
    });
    sheet.el.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => {
      rankMkt = +b.dataset.i; save(MKT_KEY, rankMkt);
      sheet.close('ok');
      scr.querySelector('[data-act="mkt"] span').textContent = RANKING.markets[rankMkt];
      const ol = scr.querySelector('.mk-rank');
      ol.innerHTML = rankRows(n);
      ol.setAttribute('aria-label', `${RANKING.markets[rankMkt]}の${RANKING.kinds[n]}ランキング`);
      scr.querySelector('.mk-body').scrollTo({ top: 0 });
    }));
  });
}

/* ================================================================
   為替
   ================================================================ */
const FXS = FX.map(x => {
  const jpy = x.pair.endsWith('/円'), dec = decOfStr(x.bid), bid = num(x.bid), ask = num(x.ask), { d, pct } = parseChg(x.chg);
  const sp = (ask - bid) * (jpy ? 100 : 10000);
  return { ...x, jpy, dec, v: bid, ask: ask, bidS: x.bid, askS: x.ask, d, pct, prev: +(bid - d).toFixed(dec), sess: 'fx', sig: .0008,
    spread: `${fmt(sp, 1)}${jpy ? '銭' : 'pips'}`, time: TIME };
});
const fxOf = id => FXS.find(x => x.id === id);
let fxFilter = 0;
const FX_FILTERS = [['すべて', () => true], ['対円', x => x.jpy], ['対米ドル', x => !x.jpy]];
/* 帯カードの折れ線(米ドル/円はホームと同じ形。ほかは詳しい画面の当日のチャートから) */
function fxSpark(x) {
  if (x.s) return spark(x.s, { w: 84, h: 26, color: LINE[x.tone], span: .62, width: 1.3, pad: 2 });
  /* 5分ごとの値は細かすぎるので、20分ごとに間引いて描く */
  const sr = daySeries(x), pts = sr.pts.filter((_, k) => k % 4 === 0 || k === sr.pts.length - 1);
  return spark(pts, { w: 84, h: 26, color: LINE[x.tone], base: x.prev, span: .62, width: 1.3, pad: 2 });
}
const fxCard = x => `<li><a class="gcard ${x.tone} mk-card mk-fcard" href="#/market/fx/${x.id}" aria-label="${esc(x.pair)} 売${x.bidS} 買${x.askS} 前日比${esc(x.chg)}">
    <b class="nm">${esc(x.pair)}</b><span class="tm num">${x.chg}</span>
    <span class="cd num">スプレッド ${x.spread}</span>
    <span class="sp">${fxSpark(x)}</span>
    <span class="bd"><i>売</i><b class="num">${x.bidS}</b></span>
    <span class="ak"><i>買</i><b class="num">${x.askS}</b></span>
  </a></li>`;
const fxList = () => FXS.filter(FX_FILTERS[fxFilter][1]).map(fxCard).join('');
const fxBody = () => `
  <div class="mk-chips" role="tablist" aria-label="通貨の絞り込み">${FX_FILTERS.map(([l], i) =>
    `<button type="button" role="tab" data-fx="${i}" class="${i === fxFilter ? 'on' : ''}" aria-selected="${i === fxFilter}">${l}</button>`).join('')}</div>
  <div class="mk-bar"><span class="mk-unit">売（BID）／買（ASK）</span><span class="mk-asof num">${TIME} 現在</span></div>
  <ul class="mk-list mk-flist">${fxList()}</ul>
  <p class="mk-note">※インターバンク市場の取引をもとにした参考レートです。外貨預金や外国株式・外国債券のお取引に使う為替レートとは異なります。</p>`;
function mountFx(scr) {
  const bar = scr.querySelector('.mk-chips');
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-fx]'); if (!b) return;
    fxFilter = +b.dataset.fx;
    bar.querySelectorAll('[data-fx]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    scr.querySelector('.mk-flist').innerHTML = fxList();
  });
}
function fxSheet(x) {
  const rel = relNews(x.id, 'fx');
  const [base, quote] = x.pair.split('/');
  return `<div class="mk-dt">
    <div class="mk-dt-hd"><h2 id="mk-dt-h">${esc(x.pair)}</h2><span class="tm num">${x.time}</span></div>
    <div class="mk-fxq">
      <div class="b"><span>売（BID）</span><b class="num">${x.bidS}</b></div>
      <div class="a"><span>買（ASK）</span><b class="num">${x.askS}</b></div>
    </div>
    <p class="mk-fxs"><span>前日比 <b class="num ${toneOf(x.d)}">${x.chg}</b></span><span>スプレッド <b class="num">${x.spread}</b></span></p>
    ${chartBlock('mk-fch')}
    <dl class="mk-ohlc"></dl>
    <p class="mk-dt-cap">チャート・4本値は売（BID）の値です。単位：1${esc(base)}あたりの${esc(quote)}</p>
    <h3 class="mk-dt-h3">この通貨について</h3>
    <p class="mk-dt-p">${esc(x.about)}</p>
    <dl class="mk-dt-dl"><div><dt>取引時間</dt><dd>${esc(SESS.fx.hours)}</dd></div></dl>
    ${rel.length ? `<h3 class="mk-dt-h3">関連ニュース</h3><ul class="mk-nminis">${rel.map(newsMini).join('')}</ul>` : ''}
    <button type="button" class="mk-extbtn" data-ext="大和ネクスト銀行（外貨預金）">外貨預金のレートを見る（大和ネクスト銀行）${icon('ext')}</button>
    <div class="mk-dt-ft"><button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>
  </div>`;
}

/* ---- 指数・為替の詳しいシート(URL で開く。閉じたら一覧へ戻る) ---- */
function openDetail(x, html, back) {
  const sheet = openSheet({ cls: 'mk-sheet', labelledby: 'mk-dt-h', html, onClose: r => { stop(); if (r !== 'route') closeTo(back); } });
  let stop = () => {};
  if (x.ok !== false) {
    const el = sheet.el.querySelector('.mk-chart'), dl = sheet.el.querySelector('.mk-ohlc');
    stop = mountChart(el, p => periodSeries(x, p), x.dec, x.unit || '', p => { dl.innerHTML = ohlcHtml(ohlcRows(periodSeries(x, p), p, x.dec, x.prev)); });
  }
  return sheet;
}

/* ================================================================
   ニュース
   ================================================================ */
/* data.js の市況の記事と、stocks.js の銘柄ごとの記事をまとめて新しい順に */
const tkey = t => { const [d, hm = '0:00'] = t.split(' '), [y, m, dd] = d.split('/').map(Number), [h, mi] = hm.split(':').map(Number); return ((((y * 13 + m) * 32 + dd) * 24 + h) * 60) + mi; };
const ALL_NEWS = [...NEWS, ...(STK.STOCK_NEWS || []).map(a => ({ ...a, cat: a.cat || a.src, by: a.by || 'D-Port マーケットニュース', codes: a.codes || [] }))]
  .filter((a, i, all) => all.findIndex(b => b.id === a.id) === i)
  .sort((a, b) => tkey(b.time) - tkey(a.time));
const newsOf = id => ALL_NEWS.find(a => String(a.id) === String(id));
/* 記事の文の中のかっこ。和文に続くかっこは全角にそろえて出す(銘柄ごとの記事 stocks.js には「上限(ストップ高)」のような半角のものもあるため)。
   数字に続くかっこ(「+256.98(+0.66%)」のような値動き)は半角のまま */
const jp = s => String(s).replace(/([^\x00-\x7f])\(([^()]*)\)/g, '$1（$2）');
const shortTime = t => { const [d, hm] = t.split(' '), p = d.split('/'); return `${p.length === 3 ? `${p[1]}/${p[2]}` : d} ${hm || ''}`.trim(); };
const CAT_ORDER = ['マーケット', '企業', '決算', '為替', '海外', '経済指標'];
const NEWS_KINDS = ['すべて', ...CAT_ORDER.filter(c => ALL_NEWS.some(a => a.cat === c)), ...new Set(ALL_NEWS.map(a => a.cat).filter(c => !CAT_ORDER.includes(c)))];
const READ_KEY = 'dport.news.read.v1', FS_KEY = 'dport.news.fs.v1';
let newsKind = 'すべて', newsShown = 20;
const PAGE = 20;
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
const newsItem = (a, read) => `<li><a class="mk-nitem${read.includes(String(a.id)) ? ' read' : ''}" href="#/market/news/${esc(a.id)}">
    <span class="hd"><span class="tm num">${esc(shortTime(a.time))}</span><span class="pill gray">${esc(a.cat)}</span>${read.includes(String(a.id)) ? '<span class="sr">既読</span>' : ''}</span>
    <b class="tt${SEG ? ' wbr' : ''}">${phrase(a.title)}</b>${icon('chevr')}
  </a></li>`;
function newsListHtml() {
  const read = load(READ_KEY, []), list = ALL_NEWS.filter(a => newsKind === 'すべて' || a.cat === newsKind);
  return `<ul class="mk-nlist">${list.slice(0, newsShown).map(a => newsItem(a, read)).join('')}</ul>
    ${list.length > newsShown ? `<button type="button" class="btn btn-white mk-more" data-act="more">もっと見る（残り<span class="num">${list.length - newsShown}</span>件）</button>` : ''}
    ${list.length ? '' : '<p class="mk-none">この分類のニュースはありません。</p>'}`;
}
const newsBody = () => `
  <div class="mk-chips" role="tablist" aria-label="ニュースの分類">${NEWS_KINDS.map(k =>
    `<button type="button" role="tab" data-kind="${esc(k)}" class="${k === newsKind ? 'on' : ''}" aria-selected="${k === newsKind}">${esc(k)}</button>`).join('')}</div>
  <div class="mk-nbox">${newsListHtml()}</div>`;
/* 札で分類を選ぶと、その分類のニュースだけを残す */
function mountNews(scr) {
  const bar = scr.querySelector('.mk-chips'), box = scr.querySelector('.mk-nbox');
  revealChip(bar);
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-kind]'); if (!b || b.dataset.kind === newsKind) return;
    newsKind = b.dataset.kind; newsShown = PAGE;
    bar.querySelectorAll('[data-kind]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    revealChip(bar);
    box.innerHTML = newsListHtml();
    scr.querySelector('.mk-body').scrollTo({ top: 0 });
  });
  box.addEventListener('click', e => {
    if (e.target.closest('[data-act="more"]')) {
      const first = newsShown;
      newsShown += PAGE;
      box.innerHTML = newsListHtml();
      box.querySelectorAll('.mk-nlist > li')[first]?.querySelector('a').focus({ preventScroll: true });
    }
  });
}
/* 文字をコピーする(クリップボードに書けないブラウザ・設定では、隠した入力欄を選んでコピーする。どちらもできなければ false) */
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* 下のやり方を試す */ }
  const ta = document.createElement('textarea');
  ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* コピーできなかった */ }
  ta.remove();
  return ok;
}
/* 本文(下のタブは出したまま、上はタイトルと戻るボタン) */
function articlePage(a) {
  const i = ALL_NEWS.indexOf(a), prev = ALL_NEWS[i + 1], next = ALL_NEWS[i - 1];
  const rel = ALL_NEWS.filter(b => b !== a && (b.codes.some(c => a.codes.includes(c)) || (b.cat === a.cat && !a.codes.length))).slice(0, 4);
  const codes = a.codes.filter(c => Q(c));
  const fs = load(FS_KEY, 1);
  return `<section class="scr mk mk-artscr">
    <div class="scr-head"><div class="mk-nav">
      <button type="button" class="mk-back" data-act="back" aria-label="戻る">${icon('chevl')}</button>
      <h1>ニュース</h1>
      <button type="button" class="mk-tool" data-act="fs" aria-label="文字の大きさを変える（いまは${['小', '中', '大'][fs]}）"><span aria-hidden="true">Aa</span></button>
      <button type="button" class="mk-tool" data-act="share" aria-label="記事のリンクをコピー">${SHARE}</button>
    </div></div>
    <div class="scr-body mk-body">
      <article class="mk-art fs${fs}">
        <p class="mk-art-meta"><span class="pill gray">${esc(a.cat)}</span><time class="num">${esc(shortTime(a.time))}</time></p>
        <h2 class="mk-art-tt">${esc(jp(a.title))}</h2>
        <p class="mk-art-by">配信元：${esc(a.by)}</p>
        <div class="mk-art-body">${a.body.map(p => `<p>${esc(jp(p))}</p>`).join('')}</div>
        ${codes.length ? `<h3 class="mk-art-h">関連銘柄</h3><ul class="mk-rows mk-art-st">${codes.map(c => stockRow(c)).join('')}</ul>` : ''}
        <p class="mk-art-note">※この記事は情報の提供を目的としたもので、特定の銘柄の売買を勧めるものではありません。投資に関する最終的な判断は、ご自身でなさるようお願いいたします。</p>
        <nav class="mk-art-nav" aria-label="前後の記事">
          ${prev ? `<a href="#/market/news/${esc(prev.id)}" class="p" data-replace>${icon('chevl')}<span class="tx"><small>前の記事</small><span class="t">${esc(prev.title)}</span></span></a>` : '<span></span>'}
          ${next ? `<a href="#/market/news/${esc(next.id)}" class="n" data-replace><span class="tx"><small>次の記事</small><span class="t">${esc(next.title)}</span></span>${icon('chevr')}</a>` : '<span></span>'}
        </nav>
        ${rel.length ? `<h3 class="mk-art-h">関連ニュース</h3><ul class="mk-nminis">${rel.map(newsMini).join('')}</ul>` : ''}
      </article>
    </div>
    ${tabbar('market')}
  </section>`;
}
function mountArticle(scr, a) {
  const read = load(READ_KEY, []);
  if (!read.includes(String(a.id))) save(READ_KEY, [...read, String(a.id)].slice(-200));
  scr.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'back') { goBack('#/market/news'); return; }
    if (act === 'fs') {
      const fs = (load(FS_KEY, 1) + 1) % 3;
      save(FS_KEY, fs);
      const art = scr.querySelector('.mk-art');
      art.classList.remove('fs0', 'fs1', 'fs2'); art.classList.add('fs' + fs);
      e.target.closest('[data-act]').setAttribute('aria-label', `文字の大きさを変える（いまは${['小', '中', '大'][fs]}）`);
      toast(`文字の大きさ：${['小', '中', '大'][fs]}`);
      return;
    }
    if (act === 'share') {
      copyText(location.href).then(ok => toast(ok ? '記事のリンクをコピーしました' : 'コピーできませんでした'));
      return;
    }
    /* 前後の記事は、履歴を積まずに入れ替える(戻るで一覧へ戻れるように) */
    const rp = e.target.closest('[data-replace]');
    if (rp && e.button === 0 && !e.metaKey && !e.ctrlKey) { e.preventDefault(); location.replace(rp.getAttribute('href')); }
  });
}

/* ================================================================
   コンテンツ(株talk・マーケット動画)
   ================================================================ */
/* 「株talk」の案内(銘柄・最新の株価材料・AI・チャット は赤) */
const KABU_TALK = `<a class="mk-ban" href="#/market/contents/kabutalk" aria-label="株talk 話題の銘柄や最新の株価材料をAIがチャットでお答えします">
    <img class="kt" src="src/img/market_kabutalk.svg" alt="" width="44" height="43">
    <p><em>話題の銘柄</em>や<em>最新の株価材料</em>を<em>AI</em>が<br><em>チャット</em>でお答えします！</p>
  </a>`;
/* 参考画像の外の札の動画のサムネイル(週刊株式マーケット・マーケット解説・セミナー) */
function thumbSvg(v) {
  const L = esc(v.label || '');
  if (v.thumb === 'weekly') {
    return `<svg viewBox="0 0 160 90" class="mk-th" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="mkw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a2754"/><stop offset="1" stop-color="#1e5ea8"/></linearGradient></defs>
      <rect width="160" height="90" fill="url(#mkw)"/>
      <g opacity=".22" stroke="#9cc8ff" stroke-width="1.4">${[[104, 30, 52], [114, 22, 44], [124, 34, 60], [134, 18, 40], [144, 12, 34], [154, 20, 38]].map(([x, a, b]) => `<line x1="${x}" x2="${x}" y1="${a}" y2="${b}"/><rect x="${x - 3}" y="${a + 5}" width="6" height="${b - a - 10}" fill="#9cc8ff" stroke="none"/>`).join('')}</g>
      <path d="M0 76 C30 66 52 72 80 58 S128 40 160 30" fill="none" stroke="#ffd23f" stroke-width="2" opacity=".8"/>
      <text x="11" y="31" fill="#fff" font-size="20" font-weight="700" letter-spacing="1">週刊</text>
      <text x="11" y="51" fill="#fff" font-size="14.5" font-weight="700">株式マーケット</text>
      <rect x="11" y="59" rx="3" width="58" height="16" fill="#ffd23f"/><text x="40" y="71" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0a2754">${L}</text>
    </svg>`;
  }
  if (v.thumb === 'kaisetsu') {
    return `<svg viewBox="0 0 160 90" class="mk-th" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="160" height="90" fill="#f6f1e7"/>
      <circle cx="140" cy="12" r="34" fill="#efe4cf"/>
      <path d="M96 66 l12-10 10 6 14-16 14-8" fill="none" stroke="#c9302c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M140 38h6v6" fill="none" stroke="#c9302c" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="11" y="24" fill="#6b5a3e" font-size="10" font-weight="700" letter-spacing="1">大和のマーケット解説</text>
      <text x="11" y="50" fill="#1b2a44" font-size="${(v.label || '').length > 7 ? 13 : 15}" font-weight="700">${L}</text>
      <rect y="72" width="160" height="18" fill="#1b2a44"/><text x="11" y="84.5" fill="#fff" font-size="9.5" font-weight="500">専門家が解説</text>
    </svg>`;
  }
  return `<svg viewBox="0 0 160 90" class="mk-th" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="mks" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c5c66"/><stop offset="1" stop-color="#19a39b"/></linearGradient></defs>
    <rect width="160" height="90" fill="url(#mks)"/>
    <circle cx="136" cy="70" r="40" fill="#fff" opacity=".08"/><circle cx="150" cy="20" r="22" fill="#fff" opacity=".07"/>
    <text x="11" y="22" fill="#bff3ee" font-size="9" font-weight="700" letter-spacing="1.6">ONLINE SEMINAR</text>
    <text x="11" y="47" fill="#fff" font-size="${(v.label || '').length > 9 ? 12.5 : 14.5}" font-weight="700">${L}</text>
    <rect x="11" y="59" rx="3" width="36" height="15" fill="#fff" opacity=".92"/><text x="29" y="70" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0c5c66">録画</text>
  </svg>`;
}
const drawn = v => ['weekly', 'kaisetsu', 'seminar'].includes(v.thumb);
const posterOf = v => (drawn(v) ? thumbSvg(v)
  : `<img src="src/img/market_thumb_${esc(v.thumb)}.svg" alt="" width="160" height="90" loading="lazy">`);
/* 動画の題名。「＜寄り付き＞」はかっこごと1つにまとめて、途中で折れたり「＞」だけが次の行に残ったりしないようにする
   (参考画像と同じ幅のときだけ、参考どおり「＜」の直後では折れるように、中身と閉じかっこを内側にもう1つまとめておく。CSS)。
   カタカナの語が続く所(ニューヨーク｜マーケット、マーケット｜フラッシュ)は、語の切れ目で折れるようにする
   (語のまとまりで折ると、1語が長すぎて「マーケッ/ト」のように最後の1字だけ次の行に残るため) */
const vtitle = t => esc(t).replace(/(ニューヨーク|マーケット)(?=マーケット|フラッシュ)/g, '$1<wbr>')
  .replace(/＜([^＜＞]+＞)/g, '<span class="br">＜<span class="nw">$1</span></span>');
/* 参考画像の6本は、参考と同じ幅の画面では参考と同じ所で折り返すよう どこでも折る(CSS)。
   ほかの幅と、ほかの動画(gen)は、句読点が行の頭に来ないよう 語のまとまりで折る */
const video = v => `<li><a class="mk-vd${drawn(v) ? ' gen' : ''}" href="#/market/contents/${esc(v.id)}">
    <span class="th">${posterOf(v)}<span class="len num">${v.len}</span></span>
    <span class="tx"><b class="tt">${vtitle(v.title)}</b><span class="dt num">${icon('clock')}${v.date} 更新</span></span>
  </a></li>`;
let vtab = 0;
const videoList = () => VIDEOS.filter(v => v.tab === vtab).map(video).join('');
const contentsBody = () => `
  <h2 class="mk-h2">サポートコンテンツ</h2>
  ${KABU_TALK}
  <div class="mk-h2 mk-vh"><h2>マーケット動画</h2><a class="info" href="#" data-toast="マーケットの動きや投資の考え方を、大和証券が動画でお届けします。動画は配信日から1年間ご覧いただけます。">${icon('info')}本コンテンツについて</a></div>
  <div class="mk-chips mk-vtabs" role="tablist" aria-label="動画の種類">${VIDEO_TABS.map((t, i) =>
    `<button type="button" role="tab" data-vt="${i}" class="${i === vtab ? 'on' : ''}" aria-selected="${i === vtab}">${esc(t)}</button>`).join('')}</div>
  <ul class="mk-videos">${videoList()}</ul>`;

/* 動画の札を押したら、その種類の動画に入れ替える */
function mountContents(scr) {
  const bar = scr.querySelector('.mk-vtabs');
  revealChip(bar);
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-vt]'); if (!b || +b.dataset.vt === vtab) return;
    vtab = +b.dataset.vt;
    bar.querySelectorAll('[data-vt]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
    revealChip(bar);
    scr.querySelector('.mk-videos').innerHTML = videoList();
  });
}

/* ---- 動画の再生シート ----
   動画そのものは持たないので、サムネイルの上で再生の動き(経過時間・進み具合・チャプター)だけを見せる。
   操作の行はサムネイルに重ねず、その下の黒い帯に置く(サムネイルの中の文字と重なって読みにくくならないように)。
   進み具合の線は、サムネイルと帯の境目に置く */
const secOf = len => len.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
const hms = (s, long) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60;
  return (long || h ? `${String(h).padStart(2, '0')}:` : '') + `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`; };
const jlen = s => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return `${h ? `${h}時間` : ''}${m}分${ss ? `${ss}秒` : ''}`; };
const SPEEDS = [1, 1.25, 1.5, 2];
const POS = {};   // 動画ごとの再生位置(閉じて開き直したら続きから)
function playerSheet(v) {
  const dur = secOf(v.len), long = dur >= 3600, rel = VIDEOS.filter(x => x.tab === v.tab && x !== v).slice(0, 3);
  return `<div class="mk-pl">
    <div class="mk-pv" data-state="paused">
      <div class="mk-pv-stage">
        <div class="mk-pv-img">${posterOf(v)}</div>
        <span class="mk-pv-live" aria-hidden="true"><i></i>再生中</span>
        <button type="button" class="mk-pv-big" data-pv="toggle" aria-label="再生">${PLAY}</button>
      </div>
      <div class="mk-pv-bar">
        <button type="button" class="mk-pv-btn" data-pv="toggle" aria-label="再生">${PLAY}</button>
        <button type="button" class="mk-pv-btn sk" data-pv="back" aria-label="10秒戻す">-10</button>
        <button type="button" class="mk-pv-btn sk" data-pv="fwd" aria-label="10秒進める">+10</button>
        <span class="mk-pv-t num"><span class="c">${hms(0, long)}</span> / ${hms(dur, long)}</span>
        <button type="button" class="mk-pv-btn sp" data-pv="speed" aria-label="再生の速さ（いまは1倍）">1.0x</button>
        <input type="range" class="mk-pv-seek" min="0" max="${dur}" step="1" value="0" aria-label="再生位置" aria-valuetext="${hms(0, long)}">
      </div>
    </div>
    <div class="mk-pl-body">
      <p class="mk-pl-tag"><span class="pill gray">${esc(VIDEO_TABS[v.tab])}</span></p>
      <h2 class="mk-pl-tt" id="mk-pl-h">${esc(v.title)}</h2>
      <p class="mk-pl-dt num">${icon('clock')}${v.date} 更新<span>再生時間 ${jlen(dur)}</span></p>
      <p class="mk-pl-desc">${esc(v.desc)}</p>
      ${v.ch?.length ? `<h3 class="mk-dt-h3">チャプター</h3><ol class="mk-chap">${v.ch.map(([s, t], i) => `<li><button type="button" data-seek="${s}" data-ci="${i}"><span class="num">${hms(s, long)}</span>${esc(t)}</button></li>`).join('')}</ol>` : ''}
      ${rel.length ? `<h3 class="mk-dt-h3">ほかの動画</h3><ul class="mk-videos mk-relv">${rel.map(video).join('')}</ul>` : ''}
      <div class="mk-dt-ft"><button type="button" class="btn btn-white" data-sheet-close>閉じる</button></div>
    </div>
  </div>`;
}
function openPlayer(v) {
  let timer = 0;
  const sheet = openSheet({ cls: 'mk-sheet mk-plsheet', labelledby: 'mk-pl-h', html: playerSheet(v),
    onClose: r => { clearInterval(timer); if (r !== 'route') closeTo('#/market/contents'); } });
  const el = sheet.el, pv = el.querySelector('.mk-pv'), seek = el.querySelector('.mk-pv-seek'), cur = el.querySelector('.mk-pv-t .c');
  const dur = secOf(v.len), long = dur >= 3600;
  let pos = POS[v.id] || 0, sp = 0;
  const chaps = [...el.querySelectorAll('[data-ci]')];
  const paint = () => {
    seek.value = Math.floor(pos);
    seek.style.setProperty('--p', `${(pos / dur * 100).toFixed(2)}%`);
    seek.setAttribute('aria-valuetext', hms(pos, long));
    cur.textContent = hms(pos, long);
    let ci = -1;
    (v.ch || []).forEach(([s], i) => { if (pos >= s) ci = i; });
    chaps.forEach((b, i) => b.classList.toggle('on', i === ci));
    POS[v.id] = pos >= dur ? 0 : pos;
  };
  const setState = st => {
    pv.dataset.state = st;
    const lbl = st === 'playing' ? '一時停止' : st === 'ended' ? 'もう一度再生' : '再生';
    el.querySelectorAll('[data-pv="toggle"]').forEach(b => { b.setAttribute('aria-label', lbl); b.innerHTML = st === 'playing' ? PAUSE : st === 'ended' ? REPLAY : PLAY; });
  };
  const play = () => {
    if (pos >= dur) pos = 0;
    setState('playing');
    clearInterval(timer);
    timer = setInterval(() => {
      pos = Math.min(dur, pos + .25 * SPEEDS[sp]);
      paint();
      if (pos >= dur) { clearInterval(timer); setState('ended'); }
    }, 250);
  };
  const pause = () => { clearInterval(timer); setState(pos >= dur ? 'ended' : 'paused'); };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-pv]');
    if (b) {
      const a = b.dataset.pv;
      if (a === 'toggle') { pv.dataset.state === 'playing' ? pause() : play(); }
      if (a === 'back') { pos = Math.max(0, pos - 10); paint(); }
      if (a === 'fwd') { pos = Math.min(dur, pos + 10); paint(); if (pos >= dur) pause(); }
      if (a === 'speed') {
        sp = (sp + 1) % SPEEDS.length;
        b.textContent = `${SPEEDS[sp].toFixed(SPEEDS[sp] % 1 ? 2 : 1).replace(/0$/, '')}x`;
        b.setAttribute('aria-label', `再生の速さ（いまは${SPEEDS[sp]}倍）`);
      }
      return;
    }
    const ch = e.target.closest('[data-seek]');
    if (ch) { pos = +ch.dataset.seek; paint(); play(); el.scrollTo?.({ top: 0 }); return; }
    /* ほかの動画は、履歴を積まずに入れ替える(閉じたら一覧へ戻る) */
    const a = e.target.closest('.mk-relv a');
    if (a) { e.preventDefault(); location.replace(a.getAttribute('href')); }
  });
  seek.addEventListener('input', () => { pos = +seek.value; paint(); });
  paint();
  if (pos > 0) setState('paused');
  return sheet;
}

/* ---- 株talk(AIに質問できるチャット) ----
   答えは、この画面の値(株価・指数・為替・ニュース)から作る。売買をすすめる質問には答えない */
const TALK_SUGGEST = ['今日の値上がり率ランキングは？', '日経平均の動きを教えて', 'ソフトバンクGが上がった理由は？', '半導体株の動きは？', '円相場はどうなってる？'];
const talkLog = [];   // 開いている間の会話([who, html])
const qLine = code => { const x = Q(code); return `<a href="${stockHref(code)}">${esc(x.name)}（${esc(code)}）</a> <b class="num">${x.price}${x.us ? '米ドル' : '円'}</b> <span class="num ${toneOf(x.d)}">${x.chg}</span>`; };
const newsLink = a => `<a class="nw" href="#/market/news/${esc(a.id)}">${icon('chevr')}${esc(a.title)}</a>`;
/* 質問の文の中から銘柄を探す(いちばん長く当たった名前の銘柄)。
   英数字の名前(NTT・AAPL など)は前後が英数字でないときだけ、3文字までのカタカナの名前(ランド など)は
   前後がカタカナでないときだけ当てる(「ブランド」で ランド に当たらないように) */
const KATA = /[ァ-ヺー]/, ALNUM = /[0-9a-z]/;
const kataOf = s => String(s).normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
/* text: ひらがなをカタカナにした質問の文 / raw: 同じ文の、ひらがなのままのもの(前後の字がカタカナかどうかは、こちらで見る。
   「トヨタの株価」の「の」を、カタカナの「ノ」とみなさないように) */
function hitWord(text, w, raw = text) {
  for (let i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + 1)) {
    const b = raw[i - 1] || '', a = raw[i + w.length] || '';
    if (/^[0-9a-z.&-]+$/.test(w) ? !ALNUM.test(b) && !ALNUM.test(a) : w.length > 3 || (!KATA.test(b) && !KATA.test(a))) return true;
  }
  return false;
}
/* 社名の呼び方(「トヨタ自動車」→「トヨタ」、「ソニーグループ」→「ソニー」、読み「ムラタセイサクショ」→「ムラタ」)。
   会社の形を表す語を後ろから外したもの。外した結果がほかの銘柄と同じになるもの・1文字だけのものは使わない
   (「三菱」のように、どの会社か決められない呼び方で答えないように。重工業・商事などは外さない) */
const NAME_TAIL = /(グループ本社|フィナンシャル・?グループ|ホールディングス|グループ|自動車|製作所|工業|本社)$/;
const KANA_TAIL = /(グループホンシャ|フィナンシャルグループ|ホールディングス|グループ|ジドウシャ|セイサクショ|コウギョウ|ホンシャ)$/;
let STEMS = null;
function stemsOf(code) {
  if (!STEMS) {
    const all = new Map();
    for (const c of CODES) {
      const x = Q(c);
      for (const s of new Set([kataOf(x.name).replace(NAME_TAIL, ''), kataOf(x.kana).replace(KANA_TAIL, '')])) {
        if (s.length < 2 || s === kataOf(x.name) || s === kataOf(x.kana)) continue;
        all.set(s, all.has(s) ? null : c);
      }
    }
    /* ほかの銘柄の正式な名前・読み・略称と同じ呼び方も外す(「ソフトバンクグループ」→「ソフトバンク」は 9434 の名前) */
    for (const c of CODES) { const x = Q(c); for (const w of [x.name, x.kana, ...x.alias.split(' ')]) if (w) all.delete(kataOf(w)); }
    STEMS = new Map();
    for (const [s, c] of all) if (c) STEMS.set(c, [...(STEMS.get(c) || []), s]);
  }
  return STEMS.get(code) || [];
}
function findInText(t) {
  const k = kataOf(t), raw = String(t).normalize('NFKC').toLowerCase();
  let best = null, bl = 0;
  for (const c of CODES) {
    const x = Q(c);
    for (const w of [c, x.name, x.kana, ...x.alias.split(' '), ...stemsOf(c)].filter(Boolean)) {
      const n = kataOf(w);
      if (n.length >= 2 && n.length > bl && hitWord(k, n, raw)) { best = c; bl = n.length; }
    }
  }
  return best;
}
function answer(text) {
  const t = text.normalize('NFKC').toLowerCase();
  const n225 = idxOf('n225'), topix = idxOf('topix'), usd = fxOf('usdjpy'), eur = fxOf('eurjpy');
  const list = codes => `<ul class="tl">${codes.map(c => `<li>${qLine(c)}</li>`).join('')}</ul>`;
  if (/おすすめ|オススメ|買うべき|売るべき|買い時|売り時|儲か|もうか|上がる銘柄|予想して/.test(text)) {
    return '申し訳ありません。株talkでは、特定の銘柄の売買をおすすめしたり、今後の株価を予想したりすることはできません。<br>株価の動きやニュースなど、判断の材料になる情報をお探しします。気になる銘柄の名前を入れてみてください。';
  }
  const code = findInText(text);
  if (code) {
    const x = Q(code), short = [x.name, ...x.alias.split(' ')].filter(w => w.length >= 2);
    /* 材料の記事は、その銘柄の名前が見出しに出てくるものを先に選ぶ */
    const a = ALL_NEWS.find(n => n.codes.includes(code) && short.some(w => n.title.includes(w.replace(/グループ$|ホールディングス$/, '')))) || ALL_NEWS.find(n => n.codes.includes(code));
    return `${qLine(code)}<br>${x.time} 時点の${x.us ? '株価（米ドル）' : '株価'}です。${x.stop ? `値幅制限の${x.stop === 'S高' ? '上限（ストップ高）' : '下限（ストップ安）'}まで動いています。` : ''}
      ${a ? `<br><br>最新の材料はこちらです。<br>${newsLink(a)}<span class="ex">${esc(jp(a.body[0]).slice(0, 90))}${a.body[0].length > 90 ? '…' : ''}</span>` : '<br>この銘柄の最近のニュースは見つかりませんでした。'}
      <br><a class="go" href="${stockHref(code)}">${esc(x.name)}の銘柄情報を見る${icon('chevr')}</a>`;
  }
  if (/値下がり|下落率|下げ/.test(t)) return `東証全体の値下がり率の上位3銘柄です（${TIME} 時点）。${list(rankList(1, 0).slice(0, 3))}<a class="go" href="#/market/ranking/1">ランキングをすべて見る${icon('chevr')}</a>`;
  if (/値上がり|上昇率|ランキング|上げ/.test(t)) return `東証全体の値上がり率の上位3銘柄です（${TIME} 時点）。${list(rankList(0, 0).slice(0, 3))}<a class="go" href="#/market/ranking/0">ランキングをすべて見る${icon('chevr')}</a>`;
  if (/売買代金|出来高|人気|活発/.test(t)) return `東証全体の売買代金の上位3銘柄です（${TIME} 時点）。${list(rankList(2, 0).slice(0, 3))}<a class="go" href="#/market/ranking/2">ランキングをすべて見る${icon('chevr')}</a>`;
  if (/半導体/.test(t)) {
    const cs = ['8035', '6920', '6857', '6146'].filter(c => Q(c)), a = ALL_NEWS.find(n => n.title.includes('半導体'));
    return `主な半導体関連株の動きです（${TIME} 時点）。${list(cs)}${a ? `関連するニュースです。<br>${newsLink(a)}` : ''}`;
  }
  if (/為替|円相場|ドル|ユーロ|円安|円高/.test(t)) {
    const a = relNews('usdjpy', 'fx', 1)[0];
    return `${TIME} 時点の為替レート（売値）です。<ul class="tl"><li><a href="#/market/fx/usdjpy">米ドル/円</a> <b class="num">${usd.bidS}</b> <span class="num ${toneOf(usd.d)}">${usd.chg}</span></li>
      <li><a href="#/market/fx/eurjpy">ユーロ/円</a> <b class="num">${eur.bidS}</b> <span class="num ${toneOf(eur.d)}">${eur.chg}</span></li></ul>${a ? newsLink(a) : ''}`;
  }
  if (/ny|ダウ|ナスダック|米国株|アメリカ|s&p|sp500/.test(t)) {
    const d = idxOf('dji'), nq = idxOf('ixic'), a = relNews('dji', 'idx', 1)[0];
    return `前日の米国市場の終値です。<ul class="tl"><li><a href="#/market/index/dji">NYダウ</a> <b class="num">${d.value}</b> <span class="num ${toneOf(d.d)}">${d.chg}</span></li>
      <li><a href="#/market/index/ixic">ナスダック</a> <b class="num">${nq.value}</b> <span class="num ${toneOf(nq.d)}">${nq.chg}</span></li></ul>${a ? newsLink(a) : ''}`;
  }
  if (/日経|topix|指数|相場|市場|株価全体|東証/.test(t)) {
    const a = relNews('n225', 'idx', 1)[0];
    return `${TIME} 時点の国内の主な指数です。<ul class="tl"><li><a href="#/market/index/n225">日経平均</a> <b class="num">${n225.value}</b> <span class="num ${toneOf(n225.d)}">${n225.chg}</span></li>
      <li><a href="#/market/index/topix">TOPIX</a> <b class="num">${topix.value}</b> <span class="num ${toneOf(topix.d)}">${topix.chg}</span></li></ul>${a ? `相場の流れはこちらのニュースをご覧ください。<br>${newsLink(a)}` : ''}`;
  }
  /* 名前の一部だけで、どの銘柄か決められないとき(「三菱の株価は？」など)は、当てはまる銘柄を並べて選んでもらう。
     文の頭の、ひらがな・記号までのひとまとまりを名前とみなして、銘柄検索と同じやり方で探す */
  const lead = (text.normalize('NFKC').trim().match(/^[^ぁ-ゖ?!、。\s]{2,12}/) || [''])[0];
  const cands = lead ? findStocks(lead) : [];
  if (cands.length) {
    return `「${esc(lead)}」に当てはまる銘柄が${cands.length}件あります。知りたい銘柄を選んでください。${list(cands.slice(0, 5))}
      <a class="go" href="#/market/search/${encodeURIComponent(lead)}">銘柄検索ですべて見る${icon('chevr')}</a>`;
  }
  return 'ご質問にお答えできる情報が見つかりませんでした。<br>銘柄名や銘柄コード、「値上がり率」「日経平均」「為替」などの言葉で、もう一度お試しください。';
}
const bubble = ([who, html]) => `<li class="mk-msg ${who}">${who === 'ai' ? '<img src="src/img/market_kabutalk.svg" alt="" width="30" height="29" class="av">' : ''}<div class="bb">${html}</div></li>`;
const talkPage = () => `<section class="scr mk mk-talk">
    <div class="scr-head"><div class="mk-nav">
      <button type="button" class="mk-back" data-act="back" aria-label="戻る">${icon('chevl')}</button>
      <h1>株talk</h1>
      <button type="button" class="mk-tool mk-reset" data-act="reset"${talkLog.length ? '' : ' disabled'}>リセット</button>
    </div></div>
    <div class="scr-body mk-body mk-talk-body">
      <p class="mk-talk-note">${icon('info')}回答はAIがこのアプリの株価・ニュースをもとに自動で作成しています。内容の正確さを保証するものではありません。投資の判断はご自身でお願いします。</p>
      <ul class="mk-msgs" aria-live="polite">
        ${bubble(['ai', 'こんにちは、株talkです。<br>話題の銘柄や最新の株価材料について、AIがお答えします。下の質問を選ぶか、銘柄名を入れてみてください。'])}
        ${talkLog.map(bubble).join('')}
      </ul>
    </div>
    <form class="mk-talk-form" autocomplete="off">
      <div class="mk-sug">${TALK_SUGGEST.map(s => `<button type="button" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <div class="mk-talk-in">
        <input type="text" maxlength="60" placeholder="銘柄名や知りたいことを入力" aria-label="株talkへの質問" enterkeyhint="send">
        <button type="submit" class="mk-send" aria-label="送る" disabled>${SEND}</button>
      </div>
    </form>
  </section>`;
function mountTalk(scr) {
  const body = scr.querySelector('.mk-talk-body'), ul = scr.querySelector('.mk-msgs'), form = scr.querySelector('form'),
    inp = form.querySelector('input'), send = form.querySelector('.mk-send'), reset = scr.querySelector('[data-act="reset"]');
  const down = () => body.scrollTo({ top: body.scrollHeight, behavior: calm() ? 'auto' : 'smooth' });
  body.scrollTop = body.scrollHeight;
  let busy = false;
  const ask = q => {
    q = q.trim();
    if (!q || busy) return;
    busy = true;
    talkLog.push(['me', esc(q)]);
    ul.insertAdjacentHTML('beforeend', bubble(['me', esc(q)]) + '<li class="mk-msg ai typing"><img src="src/img/market_kabutalk.svg" alt="" width="30" height="29" class="av"><div class="bb"><i></i><i></i><i></i><span class="sr">回答を作成しています</span></div></li>');
    inp.value = ''; send.disabled = true; reset.disabled = false;
    down();
    setTimeout(() => {
      const a = answer(q);
      talkLog.push(['ai', a]);
      ul.querySelector('.typing')?.remove();
      ul.insertAdjacentHTML('beforeend', bubble(['ai', a]));
      busy = false;
      down();
    }, calm() ? 200 : 900);
  };
  inp.addEventListener('input', () => { send.disabled = !inp.value.trim(); });
  form.addEventListener('submit', e => { e.preventDefault(); ask(inp.value); });
  scr.addEventListener('click', e => {
    const s = e.target.closest('[data-q]');
    if (s) { ask(s.dataset.q); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'back') goBack('#/market/contents');
    if (act === 'reset' && !busy) { talkLog.length = 0; ul.querySelectorAll('.mk-msg:not(:first-child)').forEach(n => n.remove()); reset.disabled = true; toast('会話をリセットしました'); }
  });
}

/* ---- 横にずらせる札の並び ---- */
/* 選んだ札が端に隠れていたら見える所までずらす(両端に 17px の余白を残す) */
function revealChip(bar) {
  const on = bar?.querySelector('.on'); if (!on) return;
  const right = on.offsetLeft + on.offsetWidth + 17 - bar.clientWidth, left = on.offsetLeft - 17;
  if (right > bar.scrollLeft) bar.scrollLeft = right;
  else if (left < bar.scrollLeft) bar.scrollLeft = Math.max(0, left);
}
/* 札の並びは、PC のマウスの縦のホイールでも横にずらせるようにする(検索のキーワードは描き直されるので、画面全体で受ける) */
function wheelX(root) {
  root.addEventListener('wheel', e => {
    const bar = e.target.closest('.mk-chips, .mk-kw, .mk-sug');
    if (!bar || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const x = bar.scrollLeft;
    bar.scrollLeft += e.deltaY;
    if (bar.scrollLeft !== x) e.preventDefault();   // 端まで来ていたら、ふつうに縦にずらす
  }, { passive: false });
}

/* ================================================================
   画面
   ================================================================ */
/* ランキングの種類の番号(範囲の外や数でないときは、いちばん近い種類) */
const rankNo = s => Math.min(Math.max(0, parseInt(s, 10) || 0), RANKING.kinds.length - 1);
const BODY = {
  watchlist: () => watchBody(),
  index: () => indexBody(),
  search: sub => searchBody(sub[1] || ''),
  ranking: sub => rankBody(rankNo(sub[1])),
  fx: () => fxBody(),
  news: () => newsBody(),
  contents: () => contentsBody(),
};
const MOUNT = { watchlist: mountWatch, search: mountSearch, ranking: mountRanking, fx: mountFx, news: mountNews, contents: mountContents };
/* URL の2つめ(シートで開く物)。知らない id なら、そのタブの一覧に直す */
const SHEETS = {
  index: id => { const x = idxOf(id); return x && (() => openDetail(x, indexSheet(x), '#/market/index')); },
  fx: id => { const x = fxOf(id); return x && (() => openDetail(x, fxSheet(x), '#/market/fx')); },
  contents: id => { const v = VIDEOS.find(x => x.id === id); return v && (() => openPlayer(v)); },
};

export function render(sub) {
  const tab = sub[0] || 'index';
  if (!BODY[tab]) return null;
  /* ニュースの本文・株talk は、それぞれ1枚の画面 */
  if (tab === 'news' && sub[1]) {
    const a = newsOf(sub[1]);
    if (!a) return null;
    return { key: 'market/news/' + a.id, html: articlePage(a), mount: root => mountArticle(root.querySelector('.mk'), a) };
  }
  if (tab === 'contents' && sub[1] === 'kabutalk') {
    return { key: 'market/kabutalk', html: talkPage(), mount: root => mountTalk(root.querySelector('.mk')) };
  }
  if (tab === 'watchlist') editing = false;
  const opener = sub[1] && SHEETS[tab]?.(sub[1]);
  return {
    key: 'market/' + tab + (tab === 'ranking' ? '/' + rankNo(sub[1]) : ''),
    html: `<section class="scr mk">
      <div class="scr-head">${toptabs(TABS, tab, 'マーケット')}</div>
      <div class="scr-body mk-body mk-${tab}">${BODY[tab](sub)}</div>
      ${tabbar('market')}
    </section>`,
    mount: root => {
      revealTab(root);
      const scr = root.querySelector('.mk');
      MOUNT[tab]?.(scr, sub);
      wheelX(scr);
      if (opener) opener();
      else if (sub[1] && SHEETS[tab]) history.replaceState(null, '', '#/market/' + tab);
    },
  };
}
