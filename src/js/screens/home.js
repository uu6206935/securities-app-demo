/* home.js — ホーム(下のタブ「ホーム」)
   灰色の地に角丸カードを縦に並べる:
   資産総額 / 目標金額 / 連携サービス / アプリ限定コンテンツ / マーケット情報 / お知らせ / 注意書き
   #/home          ホーム
   #/home/goal     目標金額を変更するシートを下から出す
   #/home/coupon   利用者特典クーポンのシートを下から出す */
import { tabbar, icon, spark, fmt, signed, esc, toast, calm } from '../ui.js';
import { HOME, HOME_COUPON, INDICES, FX, WATCH, RANKING, NOTICES, NEWS } from '../data.js';
import { isUnread, watchLists, watchCur } from '../store.js';
/* 銘柄の値段と当日の値動きは、銘柄詳細と同じ stocks.js から取る(同じ銘柄がどこでも同じ値段・同じ形になるように)。
   読み込めなかったときもホームは出せるよう、別に読み込んで、だめなら data.js の値を使う */
const STK = await import('../stocks.js').catch(err => { console.error('stocks.js を読み込めませんでした', err); return null; });
/* 連携サービスをいま連携しているか(アカウント画面で解除すると変わる)。読み込めなかったときは、参考画像どおり連携中として扱う */
const ACC = await import('./account.js').catch(err => { console.error('account.js を読み込めませんでした', err); return null; });
const isLinked = name => (ACC?.isLinked ? ACC.isLinked(name) : true);
/* 指数・為替の当日の値動き。マーケットの詳しい画面(market.js)が当日の値動きを出してくれるなら、それをそのまま使う */
const MK = await import('./market.js').catch(err => { console.error('market.js を読み込めませんでした', err); return null; });

/* ---- この画面だけの状態 ---- */
/* シートを画面の中のボタン(変更・バナー)から開いたか(閉じるときに履歴を1つ戻すため) */
let openedHere = false;
/* シートを閉じている途中か(決定・✕・Esc を続けて押しても、履歴を2回動かさないため) */
let closing = false;
/* クーポンコードを表示したクーポン(シートを閉じて開き直しても、表示したままにする) */
const shownCodes = new Set();
/* 目標金額を変えた直後だけ、進み具合のバーを前の長さから新しい長さへ伸び縮みさせる(変わったことが目で分かるように) */
let barFrom = null;
/* シートを開いたボタン(閉じたあと、キーボードで続けて操作できるよう、そこへフォーカスを戻す) */
let returnTo = null;

/* 目標金額(シートで変更すると localStorage に覚え、アプリを開き直してもそのまま) */
const GOAL_KEY = 'dport.home.goal';
const MAX_DIGITS = 13;
const MAX_GOAL = 10 ** MAX_DIGITS - 1;
function loadGoal() {
  try {
    const v = Number(localStorage.getItem(GOAL_KEY));
    if (Number.isSafeInteger(v) && v >= 1 && v <= MAX_GOAL) return v;
  } catch {}
  return HOME.goal;
}
function saveGoal(v) { try { localStorage.setItem(GOAL_KEY, String(v)); } catch {} }
/* 達成率: 最初の目標(参考画像の 9,999,999,999,999円)のときは参考画像どおりの 80.00%、
   それ以外は 資産総額 ÷ 目標 で計算する */
const rateOf = g => (g === HOME.goal ? HOME.rate : g > 0 ? HOME.total / g * 100 : 0);

/* 金額を隠す/出す(資産総額と目標金額で別々。localStorage に覚える) */
const HIDE_KEY = 'dport.home.hide';
function loadHide() {
  try { return { total: false, goal: false, ...JSON.parse(localStorage.getItem(HIDE_KEY) || '{}') }; }
  catch { return { total: false, goal: false }; }
}
function saveHide(h) { try { localStorage.setItem(HIDE_KEY, JSON.stringify(h)); } catch {} }

const MASK = '******';

/* 目のアイコン(参考画像は ui.js のものより太めの線で、瞳は太い輪)。
   隠しているときは斜線入り。斜線の両わきは mask で切り抜く(押したときにカードの色が変わっても目立たないように) */
const EYE_PATH = '<path d="M2 12s3.7-6.4 10-6.4S22 12 22 12s-3.7 6.4-10 6.4S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/>';
const EYE = `<svg class="ic hm-eye-on" viewBox="0 0 24 24" aria-hidden="true">${EYE_PATH}</svg>`;
const eyeOff = k => `<svg class="ic hm-eye-off" viewBox="0 0 24 24" aria-hidden="true"><mask id="hm-eye-m-${k}"><rect width="24" height="24" fill="#fff"/><path d="M4 3.6 20 20.4" stroke="#000" stroke-width="4.2" stroke-linecap="round"/></mask><g mask="url(#hm-eye-m-${k})">${EYE_PATH}</g><path d="M4 3.6 20 20.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const EYE_WHAT = { total: '資産総額', goal: '目標金額' };
function eyeBtn(k, hidden) {
  return `<button type="button" class="hm-eye" data-eye="${k}" aria-pressed="${hidden}" aria-label="${EYE_WHAT[k]}を${hidden ? '表示する' : '隠す'}">${EYE}${eyeOff(k)}</button>`;
}

/* ⓘ(参考画像は ui.js のものより大きく、線が太い) */
const INFO = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 11.2v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.8" r="1.25" fill="currentColor"/></svg>';
/* 鎖(サービス連携のタイル)。かぎ形の輪2つを斜めに絡めた形(まん中が S 字になる) */
const CHAIN = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.6 13.8a4.6 4.6 0 0 1-.5-6.9l3-3a4.6 4.6 0 0 1 6.5 6.5l-2.1 2.1M13.4 10.2a4.6 4.6 0 0 1 .5 6.9l-3 3a4.6 4.6 0 0 1-6.5-6.5l2.1-2.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* 金額: 出しているときの文字と隠したときの「******」を両方置き、カードの .hide で切り替える */
const amt = v => `<span class="hm-v">${v}</span><span class="hm-m" aria-hidden="true">${MASK}</span>`;

/* ---- 1) 資産総額 ----
   カード全体を押すと資産情報へ(ⓘと目のアイコンは、その上に重ねたボタン) */
function totalCard(h) {
  const pl = `${signed(HOME.pl, 1)}円 (${signed(HOME.plPct, 2)}%)`;
  const prev = `${signed(HOME.prev, 1)}円 (${signed(HOME.prevPct, 2)}%)`;
  return `<section class="hm-card hm-total${h.total ? ' hide' : ''}" data-box="total" aria-label="資産総額">
    <a class="hm-cover" href="#/assets" aria-label="資産情報を見る"></a>
    <div class="hm-hd">
      <h2>資産総額</h2>
      <button type="button" class="hm-info" aria-label="資産総額について" aria-expanded="false" aria-controls="hm-tip">${INFO}</button>
      ${eyeBtn('total', h.total)}
    </div>
    <p class="hm-big num">${amt(fmt(HOME.total, 2))}<span class="yen">円</span></p>
    <dl class="hm-rows">
      <div><dt>評価損益</dt><dd class="up num">${amt(pl)}</dd></div>
      <div><dt>前回ログイン日比</dt><dd class="up num">${amt(prev)}</dd></div>
    </dl>
    <p class="hm-date num">${HOME.prevDate}</p>
    <div class="hm-tip" id="hm-tip" role="note" hidden>
      <p>連携しているサービスでお持ちの資産を、円に換算して合計した金額です。</p>
      <dl>
        <div><dt>評価損益</dt><dd>評価金額と取得金額の差</dd></div>
        <div><dt>前回ログイン日比</dt><dd>前回ログインした日（<span class="num">${HOME.prevDate}</span>）からの増減</dd></div>
      </dl>
    </div>
  </section>`;
}

/* ---- 2) 目標金額 ---- */
/* 進み具合のバー: 左の丸い端の分(24px)を足した長さにする(80% のとき参考画像の右端に合う) */
const barPct = rate => Math.max(0, Math.min(100, rate));
const barWidth = bar => (bar > 0 ? `calc(24px + (100% - 24px) * ${(bar / 100).toFixed(4)})` : '0px');
function goalCard(h, goal) {
  const rate = rateOf(goal);
  const bar = barPct(rate);
  return `<section class="hm-card hm-goal${h.goal ? ' hide' : ''}${rate >= 100 ? ' done' : ''}" data-box="goal" aria-label="目標金額">
    <div class="hm-hd">
      <h2>目標金額</h2>
      ${eyeBtn('goal', h.goal)}
    </div>
    <div class="hm-goal-row">
      <a class="hm-sbtn hm-chg" href="#/home/goal" data-sheet aria-label="目標金額を変更">変更</a>
      <div class="hm-goal-v">
        <p class="hm-gnum num">${amt(fmt(goal))}<span class="yen">円</span></p>
        <p class="hm-rate">達成率 <b class="num">${amt(fmt(rate, 2))}</b> <span>%</span></p>
      </div>
    </div>
    <div class="hm-bar" role="progressbar" aria-label="目標の達成率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${bar.toFixed(2)}"><i style="width:${barWidth(bar)}"></i></div>
  </section>`;
}

/* ---- 3) 連携サービス(簡単ログイン) ----
   オンライントレードと DAIWA LIFEPLAN はアプリの外(外部サイトへ移る確認のシート)、サービス連携はアカウント画面へ。
   DAIWA LIFEPLAN はアカウント画面で解除できる。解除したあとは開けない(解除の確認で「開けなくなります」と伝えている)ので、
   タイルを薄くして「未連携」と添え、押すと連携サービスを追加する画面(そこで連携し直せる)へ */
function lifeplanTile() {
  const img = '<img src="src/img/home_lifeplan.svg" width="60" height="60" alt="">';
  if (isLinked('DAIWA LIFEPLAN')) {
    return `<button type="button" class="hm-tile hm-lp" data-ext="DAIWA LIFEPLAN" aria-label="DAIWA LIFEPLAN">${img}</button>`;
  }
  return `<a class="hm-tile hm-lp off" href="#/account/add" aria-label="DAIWA LIFEPLAN(未連携。押すと連携の画面へ)">${img}<span class="hm-lp-off" aria-hidden="true">未連携</span></a>`;
}
function linkCard() {
  return `<section class="hm-card hm-links" aria-label="連携サービス(簡単ログイン)">
    <div class="hm-hd"><h2>連携サービス（簡単ログイン）</h2></div>
    <div class="hm-tiles">
      <button type="button" class="hm-tile hm-dt" data-ext="オンライントレード" aria-label="大和証券 オンライントレード">
        <span class="hm-dt-logo" aria-hidden="true">大和証券</span><span class="hm-dt-txt" aria-hidden="true">オンライン<br>トレード</span>
      </button>
      ${lifeplanTile()}
      <a class="hm-tile hm-svc" href="#/account">${CHAIN}<span>サービス連携</span></a>
    </div>
  </section>`;
}

/* ---- 4) アプリ限定コンテンツ ----
   見出しの右の外部リンクの印は、コンテンツのサイト(アプリの外)。バナーはクーポンのシートを出す */
function contentCard() {
  return `<section class="hm-card hm-app" aria-label="アプリ限定コンテンツ">
    <div class="hm-hd"><h2>アプリ限定コンテンツ</h2><button type="button" class="hm-ext" aria-label="アプリ限定コンテンツのサイトを開く" data-ext="アプリ限定コンテンツ">${icon('ext')}</button></div>
    <a class="hm-banner" href="#/home/coupon" data-sheet aria-label="D-Port 利用者特典クーポンを見る">
      <img src="src/img/home_coupon.svg" width="324" height="77" alt="D-Port 利用者特典クーポン Special Coupon">
    </a>
  </section>`;
}

/* ---- 5) マーケット情報(参考画像はここで切れているので、指数・為替、ウォッチリスト、最新ニュースの小さな一覧を補う) ---- */
/* 折れ線の長さは時刻に合わせる: 東京の 15:15 は取引時間(5分ごとに66区切り)の 63 区切りめ、NY の 6:00 は取引の終わり */
const JP_NOW = 63 / 66;
/* 小さな折れ線は 15分ごと(5分ごとの値の3つに1つ)に間引いて描く。
   5分ごとの値をそのまま 58px に詰めると、ギザギザが細かすぎて形が読めないため(最後の点=いまの値は必ず残す) */
const thin = pts => pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1);

/* ---- 指数・為替の当日の値動き ----
   押した先の詳しい画面(#/market/index/<id>・#/market/fx/<id>)の「1日」のチャートと同じ形にするため、
   market.js の daySeries と同じ作り方(同じ乱数の種・同じ取引時間・同じ高値と安値)で作る。
   market.js が当日の値動きを返す関数(idxDay)を出していれば、そちらを優先して使う */
const num = s => parseFloat(String(s).replace(/[,\s]/g, ''));
const chgNum = s => { const m = String(s).replace(/[,\s]/g, '').match(/^([+-]?[\d.]+)\(/); return m ? +m[1] : 0; };
/* 取引時間(分)。segs は [始まりの時刻(0:00 からの分), 長さ]、now は 11/22 15:15 時点で取引の始まりから何分か */
const SESS = { jp: { segs: [[540, 150], [750, 180]], now: 315 }, us: { segs: [[1410, 390]], now: 390 }, fx: { segs: [[420, 1440]], now: 495 } };
const roundTo = (v, dec) => +v.toFixed(dec);
const gauss = r => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
/* out[i0]=v0 から out[i1]=v1 までを、でこぼこにつなぐ(対数で考える)。lo〜hi の外へ出た所は、その線で折り返す */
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
/* x: { id, v 現在値, prev 前日終値, dec, cdec?, sess, sig?, ohlc?, ohlcT? }(market.js の指数・為替と同じ形)。
   返すのは 5分ごとの値と、折れ線の長さ(取引時間のうち、いまの時刻までの割合) */
function daySeries(x) {
  const s = SESS[x.sess], len = s.segs.reduce((a, [, l]) => a + l, 0), last = Math.round(s.now / 5), r = STK.rng(x.id + ':i');
  const out = new Array(last + 1), cd = x.cdec ?? x.dec;
  const amp = Math.abs(x.v - x.prev) || x.v * .002;
  let [o, h, l] = x.ohlc || [];
  if (o == null) {
    o = roundTo(x.prev + (x.v - x.prev) * (r() * .35 - .1), x.dec);
    const R = Math.max(amp * (.5 + r() * .5), x.v * (x.sig ?? .0013) * 2.5) / x.v;
    bridge(out, 0, o, last, x.v, R / (1.25 * Math.sqrt(last)), r);
    for (let k = 0; k <= last; k++) out[k] = roundTo(out[k], cd);
  } else {
    const up = x.v >= o, pick = (a, b) => a + Math.floor(r() * (b - a + 1));
    const early = () => pick(2, Math.round(last * .35)), late = () => pick(Math.round(last * .6), last - 3);
    const at5 = m => Math.max(1, Math.min(last - 1, Math.round(m / 5)));
    const kh = x.ohlcT ? at5(x.ohlcT[0]) : up ? late() : early(), kl = x.ohlcT ? at5(x.ohlcT[1]) : up ? early() : late();
    const sig = Math.min(x.sig ?? .0013, Math.max(Math.log(h / l), 1e-4) / (2.2 * Math.sqrt(last)));
    const anchors = new Map([[0, o], [last, x.v], [kh, h], [kl, l]]);
    const keys = [...anchors.keys()].sort((a, b) => a - b);
    for (let j = 0; j + 1 < keys.length; j++) bridge(out, keys[j], anchors.get(keys[j]), keys[j + 1], anchors.get(keys[j + 1]), sig, r, l, h);
    for (let k = 0; k <= last; k++) out[k] = roundTo(Math.min(h, Math.max(l, out[k])), cd);
  }
  return { pts: out, span: last * 5 / len };
}
function dayOf(x) {
  try {
    const d = MK?.idxDay?.(x.id);
    if (Array.isArray(d?.pts) && d.pts.length > 1) return { pts: d.pts, span: Array.isArray(d.x) ? d.x[d.x.length - 1] : d.span ?? 1 };
  } catch { /* 出してくれなければ、ここで作る */ }
  return STK?.rng ? daySeries(x) : null;
}
/* 指数(data.js の INDICES)と為替(FX)を、上の daySeries に渡せる形にする */
const idxX = x => { const v = num(x.value), d = chgNum(x.chg); return { ...x, v, prev: roundTo(v - d, x.dec ?? 2) }; };
const fxX = f => {
  const dec = (String(f.bid).split('.')[1] || '').length, v = num(f.bid);
  return { ...f, name: f.pair, value: f.bid, time: '11/22 15:15', v, prev: roundTo(v - chgNum(f.chg), dec), dec, sess: 'fx', sig: .0008 };
};

/* 日経平均の折れ線だけは、マーケットの「指標・指数」のカード(参考画像)と同じ形(data.js の s)にする
   (詳しい画面の「1日」のチャートをこの形に通すのは market.js の側の仕事)。
   点が10ほどしかなく、ほかの行(15分ごとの値動き)と並ぶと角張って見えるので、点と点の間を埋めて小さな揺れを足す
   (揺れは名前から決めるので、開くたびに形が変わることはない) */
function densify(pts, name, per = 2) {
  let seed = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) - .5;
  const amp = (Math.max(...pts) - Math.min(...pts) || 1) * .07;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    for (let k = 1; k <= per; k++) {
      const v = pts[i - 1] + (pts[i] - pts[i - 1]) * k / per;
      out.push(k === per ? pts[i] : v + rnd() * amp);
    }
  }
  return out;
}
/* 押すと、その指数・通貨の詳しい画面へ。line: 折れ線({ pts, base 点線の高さ, span 長さ }) */
const withLine = (x, href, line) => ({ ...x, href, line });
const MARKET = (() => {
  const n225 = INDICES.find(x => x.id === 'n225');
  const rows = [withLine(n225, '#/market/index/n225', { pts: densify(n225.s, n225.name), base: n225.s[0], span: JP_NOW })];
  for (const id of ['topix', 'dji']) {
    const x = idxX(INDICES.find(i => i.id === id)), d = dayOf(x);
    rows.push(withLine(x, `#/market/index/${id}`, d && { pts: thin(d.pts), base: x.prev, span: d.span }));
  }
  /* 為替は24時間の取引で、15:15 はまだ1日(7:00〜翌7:00)の3分の1ほど。時刻どおりの長さでは欄の左に小さく縮んで形が読めないので、
     きょう 7:00 からいままでの値動きを欄いっぱいに描く(形は詳しい画面の「1日」のチャートと同じ) */
  const f = fxX(FX.find(x => x.id === 'usdjpy')), d = dayOf(f);
  rows.push(withLine(f, `#/market/fx/${f.id}`, d && { pts: thin(d.pts), base: f.prev, span: 1 }));
  return rows;
})();
/* 前日比の書き方をそろえる。元の値は「+256.98 (+0.66%)」と「+12.4(+0.22%)」が混じっている(参考画像のまま)ので、
   同じ一覧に並べるときは、かっこの前の空きを取って銘柄詳細と同じ「+7.5(+0.67%)」の形にする */
const chgText = c => String(c).replace(/\s+\(/, '(');
const lineColor = tone => (tone === 'red' ? 'var(--up-line)' : 'var(--down-line)');
/* 折れ線の欄(指数・為替とウォッチリストで同じ大きさ・同じ位置。線が作れなかった行も、欄だけは空けて縦をそろえる) */
const sparkCell = (ln, tone) => `<span class="sp">${ln ? spark(ln.pts, { w: 58, h: 26, color: lineColor(tone), base: ln.base, span: ln.span, width: 1.2 }) : ''}</span>`;
function marketRow(x) {
  return `<li><a href="${x.href}" class="hm-mrow">
    <span class="nm"><b>${esc(x.name)}</b><small class="num">${x.time}</small></span>
    ${sparkCell(x.line, x.tone)}
    <span class="vl"><b class="num">${x.value}</b><small class="num ${x.tone === 'red' ? 'up' : 'dn'}">${chgText(x.chg)}</small></span>
  </a></li>`;
}
/* ウォッチリストの銘柄(マーケットのウォッチリストでいま選んでいるリストの、上から3つ。同じ並び・同じ値段)。
   押すとその銘柄の詳しい画面へ */
const WATCH_N = 3;
/* 1日の取引時間を5分ごとに区切った数(日本 9:00〜11:30・12:30〜15:30 の 330 分、米国 390 分。stocks.js と同じ)。
   折れ線を「いまの時刻まで」の長さで止めるのに使う */
const STEPS = { JP: 66, US: 78 };
/* 銘柄コードから、一覧に出す値段・前日比・折れ線を作る(stocks.js → data.js のウォッチリスト・ランキングの順に探す) */
function stockOf(code) {
  const q = STK?.quote(code);
  if (q) {
    let line = null;
    try {
      const d = STK.intraday(code);
      line = { pts: thin(d.pts), base: STK.STOCKS[code].prev, span: Math.min(1, (d.pts.length - 1) / STEPS[d.mk]) };
    } catch { /* 折れ線が作れなくても、値段は出す */ }
    return { ...q, line, unit: q.unit === '円' ? '' : q.unit };
  }
  const x = WATCH.find(w => w.code === code) || RANKING.rows.find(w => w.code === code);
  if (!x) return null;
  return { ...x, tone: x.tone || (String(x.chg).startsWith('-') ? 'blue' : 'red'), line: x.s ? { pts: x.s, span: .62 } : null };
}
function watchRow(x) {
  return `<li><a href="#/stock/${encodeURIComponent(x.code)}" class="hm-mrow hm-wrow">
    <span class="nm"><b>${esc(x.name)}</b><small class="num">${esc(x.code)}　${esc(x.market)}</small></span>
    ${sparkCell(x.line, x.tone)}
    <span class="vl"><b class="num">${x.price}${x.unit ? `<i>${esc(x.unit)}</i>` : ''}</b><small class="num ${x.tone === 'red' ? 'up' : 'dn'}">${chgText(x.chg)}</small></span>
  </a></li>`;
}
function watchPart() {
  const list = watchLists()[watchCur()] || { name: 'ウォッチリスト1', codes: WATCH.map(x => x.code) };
  const rows = list.codes.map(stockOf).filter(Boolean);
  /* リストの名前だけ(「米国株」など)では何の一覧か分かりにくいので、ウォッチリストの名前と分かる形にする */
  const title = /ウォッチリスト/.test(list.name) ? list.name : `ウォッチリスト（${list.name}）`;
  const head = `<div class="hm-sub hm-sub2"><h3>${esc(title)}</h3>${rows.length
    ? `<a href="#/market/watchlist" class="hm-sub-more"><span class="num">${list.codes.length}</span>銘柄をすべて見る${icon('chevr')}</a>` : ''}</div>`;
  if (!rows.length) {
    return `${head}<div class="hm-wempty"><p>このリストには、まだ銘柄が登録されていません</p><a class="hm-sbtn" href="#/market/search">${icon('search')}銘柄を探す</a></div>`;
  }
  return `${head}<ul class="hm-mlist">${rows.slice(0, WATCH_N).map(watchRow).join('')}</ul>`;
}
/* 最新ニュース(マーケットの「ニュース」のタブと同じ記事を、同じく新しい順に並べた上から3件)。
   押すと記事の本文へ。マーケットで読んだ記事は、あちらと同じく題を薄くする(読んだ記事は localStorage の dport.news.read.v1) */
const NEWS_N = 3;
const tkey = t => { const [d, hm = '0:00'] = t.split(' '), [y, m, dd] = d.split('/').map(Number), [h, mi] = hm.split(':').map(Number); return (((y * 13 + m) * 32 + dd) * 24 + h) * 60 + mi; };
const LATEST = [...NEWS, ...(STK?.STOCK_NEWS || []).map(a => ({ ...a, cat: a.cat || a.src }))]
  .filter((a, i, all) => a.time && all.findIndex(b => b.id === a.id) === i)
  .sort((a, b) => tkey(b.time) - tkey(a.time)).slice(0, NEWS_N);
/* 「2025/11/22 14:40」→「11/22 14:40」(年はどこにも出さない決まり) */
const shortTime = t => t.replace(/^\d{4}\//, '');
function newsRead() {
  try { const v = JSON.parse(localStorage.getItem('dport.news.read.v1')); return Array.isArray(v) ? v.map(String) : []; }
  catch { return []; }
}
function newsPart() {
  if (!LATEST.length) return '';
  const read = newsRead();
  const row = a => {
    const r = read.includes(String(a.id));
    return `<li><a class="hm-nwrow${r ? ' read' : ''}" href="#/market/news/${encodeURIComponent(a.id)}">
      <span class="hm-nwmeta"><span class="num">${esc(shortTime(a.time))}</span><span class="hm-nwcat">${esc(a.cat)}</span>${r ? '<span class="hm-sr">既読</span>' : ''}</span>
      <span class="hm-nwtitle">${esc(a.title)}</span>
    </a></li>`;
  };
  return `<div class="hm-sub hm-sub2"><h3>最新ニュース</h3><a href="#/market/news" class="hm-sub-more">ニュースをすべて見る${icon('chevr')}</a></div>
    <ul class="hm-nwlist">${LATEST.map(row).join('')}</ul>`;
}
function marketCard() {
  return `<section class="hm-card hm-market" aria-label="マーケット情報">
    <div class="hm-hd"><h2>マーケット情報</h2><a class="hm-sbtn hm-watch" href="#/market/watchlist">ウォッチリスト</a></div>
    <h3 class="hm-sub">主要指数・為替</h3>
    <ul class="hm-mlist">${MARKET.map(marketRow).join('')}</ul>
    ${watchPart()}
    ${newsPart()}
    <a class="hm-more" href="#/market/index">マーケット情報をもっと見る${icon('chevr')}</a>
  </section>`;
}

/* ---- 6) お知らせ(新しい順に3件。未読は赤い点と太字。押すと本文へ) ---- */
const NOTICE_N = 3;
const CAT = { '重要': 'imp', 'お取引': 'tr', 'メンテナンス': 'mt', 'キャンペーン': 'cp', 'サービス': 'sv', 'マーケット': 'mk' };
/* 題が「【」などの始めのかっこで始まるときは、かっこの左の空きのぶん左へ出して、札と左をそろえる(お知らせ画面と同じ) */
function noticeRow(n) {
  const un = isUnread(n);
  return `<li><a class="hm-nrow${un ? ' unread' : ''}" href="#/notice/${n.id}">
    <span class="hm-nmeta"><i class="hm-ndot" aria-hidden="true"></i><span class="hm-ncat ${CAT[n.cat] || ''}">${esc(n.cat)}</span><span class="num">${esc(n.date)}</span>${un ? '<span class="hm-sr">未読</span>' : ''}</span>
    <span class="hm-ntitle${/^[【「『（〔［〈《]/.test(n.title) ? ' hang' : ''}">${esc(n.title)}</span>
  </a></li>`;
}
function noticeCard() {
  const un = NOTICES.filter(isUnread).length;
  return `<section class="hm-card hm-news" aria-label="お知らせ">
    <div class="hm-hd"><h2>お知らせ</h2>${un ? `<span class="hm-unread">未読 <b class="num">${un}</b>件</span>` : ''}</div>
    <ul class="hm-nlist">${NOTICES.slice(0, NOTICE_N).map(noticeRow).join('')}</ul>
    <a class="hm-more" href="#/notice">お知らせをすべて見る${icon('chevr')}</a>
  </section>`;
}

/* ---- 7) 注意書き(実際の証券アプリのホームの下にある、数字の見方の説明) ---- */
const FOOT = `<footer class="hm-foot">
  <p>資産総額・評価損益は、連携サービスから受け取った前営業日の終値などをもとに計算した概算です。</p>
  <p>外貨建ての資産は、各社が定める為替レートで円に換算しています。</p>
  <p>株価・指数・為替は、20分以上遅れて表示される場合があります。</p>
</footer>`;

/* ---- 下から出すシート(目標金額の変更・クーポン)の共通の枠 ---- */
function sheetShell(cls, title, body) {
  return `<div class="sheet-dim" data-close></div>
  <div class="sheet hm-sheet ${cls}" role="dialog" aria-modal="true" aria-labelledby="hm-sh-t" tabindex="-1">
    <div class="sheet-grip"></div>
    <div class="hm-sh-head"><h2 id="hm-sh-t">${title}</h2><button type="button" class="hm-sh-x" data-close aria-label="閉じる">${icon('close')}</button></div>
    <div class="hm-sh-body">${body}</div>
  </div>`;
}

/* シートを閉じる(画面の中から開いたときは履歴を戻す。URL を直接開いたときは置き換える)。
   ほかの画面のシート(ui.js)と同じく、下へ下がって消えてから URL を変える(動きを減らす設定のときはすぐ)。
   閉じている途中にもう一度呼ばれても何もしない */
function closeSheet() {
  if (closing) return;
  closing = true;
  const scr = document.querySelector('#view .hm');
  scr?.querySelectorAll('.hm-sheet, .sheet-dim').forEach(el => el.classList.add('out'));
  const go = () => {
    /* 下がっている間にブラウザの戻るなどで画面が替わっていたら、何もしない */
    if (!scr?.isConnected) return;
    if (openedHere) { openedHere = false; history.back(); }
    else location.replace('#/home');
  };
  if (scr && !calm()) setTimeout(go, 200); else go();
}

/* シートの共通の動き: ✕・後ろの暗い所・Esc で閉じる、Tab はシートの中だけを回る。
   つまみを下へ引いて閉じるのは main.js(引き終わると後ろの暗い所を押したことにする) */
function mountSheet(scr) {
  const sheet = scr.querySelector('.hm-sheet');
  scr.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
  /* シートの後ろ(カードと下のタブ)には触れないようにする */
  scr.querySelectorAll('.hm-body, .tabbar').forEach(el => { el.inert = true; });
  scr.addEventListener('keydown', e => {
    /* シートの上にさらに開いたシート(外部サイトへの確認など)の中のキーは、そちらに任せる */
    const top = e.target.closest?.('.sheet');
    if (top && top !== sheet) return;
    if (e.key === 'Escape' && !e.isComposing) { closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button, input, a[href]')].filter(el => !el.disabled && el.offsetParent);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  sheet.focus({ preventScroll: true });
  return sheet;
}

/* ---- 目標金額を変更するシート ---- */
const CANDS = [
  [1000000, '100万円'], [3000000, '300万円'], [5000000, '500万円'], [10000000, '1,000万円'],
  [20000000, '2,000万円'], [30000000, '3,000万円'], [50000000, '5,000万円'], [100000000, '1億円'],
];
/* 金額を「兆・億・万」の読みで書く(桁の打ち間違いに気づけるよう、入力欄の下に出す)。例: 12,000,000 → 1,200万円 */
function yomi(v) {
  if (!v) return '';
  let r = v, s = '';
  for (const [u, n] of [['兆', 1e12], ['億', 1e8], ['万', 1e4]]) {
    const q = Math.floor(r / n);
    if (q) { s += fmt(q) + u; r -= q * n; }
  }
  return s + (r ? fmt(r) : '') + '円';
}
/* h: 金額を隠しているか。隠している金額はシートの中でも「******」にする(目標の入力欄は空で始める) */
function goalSheet(h, goal) {
  return sheetShell('hm-gsheet', '目標金額の変更', `
      <p class="hm-sh-note">金額を入力するか、候補から選んでください。</p>
      <label class="hm-sh-field"><input id="hm-goal-in" type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${h.goal ? '' : fmt(goal)}"${h.goal ? ` placeholder="${MASK}"` : ''} aria-label="目標金額(円)" aria-describedby="hm-sh-msg"><span>円</span></label>
      <p class="hm-sh-msg" id="hm-sh-msg"><span class="hm-sh-yomi">${h.goal ? '' : yomi(goal)}</span><span class="hm-sh-err" role="alert"></span></p>
      <div class="hm-cands">${CANDS.map(([v, l]) => `<button type="button" class="hm-cand${v === goal && !h.goal ? ' on' : ''}" data-v="${v}" aria-pressed="${v === goal && !h.goal}">${l}</button>`).join('')}</div>
      <p class="hm-sh-rate">資産総額 <b class="num">${h.total ? MASK : fmt(HOME.total, 2)}</b>円 ・ 達成率 <b class="num" id="hm-sh-rate">${fmt(rateOf(goal), 2)}</b>%</p>
      <button type="button" class="btn btn-red hm-sh-ok">決定する</button>`);
}

/* 入力された文字から数字だけを取り出す(全角の数字は半角にする) */
const digitsOf = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[^0-9]/g, '');

/* シートの中の動き: 入力の整形、読みの表示、候補ボタン、達成率の見込み、決定 */
function mountGoal(scr, h, goal) {
  const field = scr.querySelector('.hm-sh-field');
  const input = scr.querySelector('#hm-goal-in');
  const yomiEl = scr.querySelector('.hm-sh-yomi');
  const err = scr.querySelector('.hm-sh-err');
  const preview = scr.querySelector('#hm-sh-rate');
  /* 目標を隠していて入力欄が空のときは、今の目標のまま(決定しても変えない) */
  const keep = () => h.goal && !input.value.trim();
  const valueOf = () => {
    const d = digitsOf(input.value).replace(/^0+/, '');
    return d ? Number(d) : (keep() ? goal : 0);
  };
  const setErr = msg => {
    err.textContent = msg; field.classList.toggle('bad', !!msg); yomiEl.hidden = !!msg;
    input.setAttribute('aria-invalid', String(!!msg));
  };
  const show = (v, msg = '') => {
    preview.textContent = fmt(rateOf(v), 2);
    yomiEl.textContent = keep() ? '' : yomi(v);
    scr.querySelectorAll('.hm-cand').forEach(b => {
      const on = Number(b.dataset.v) === v && !keep();
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    setErr(msg);
  };
  /* 3桁ごとにカンマを入れ直す。カーソルは右から数えた数字の数で元の位置に戻す。
     13桁を超えたら、いま入れた数字(カーソルのすぐ左)を削って、13桁までと知らせる。カンマだけを消したときは、その隣の数字を消す */
  let last = digitsOf(input.value);
  const sync = e => {
    const raw = input.value;
    const caret = input.selectionEnd ?? raw.length;
    let d = digitsOf(raw);
    let right = digitsOf(raw.slice(caret)).length;
    if (e?.inputType?.startsWith('delete') && d === last && d) {
      const at = d.length - right;
      if (e.inputType === 'deleteContentForward') { if (right > 0) { d = d.slice(0, at) + d.slice(at + 1); right--; } }
      else if (at > 0) d = d.slice(0, at - 1) + d.slice(at);
    }
    const over = d.length - MAX_DIGITS;
    if (over > 0) { const at = d.length - right; d = d.slice(0, Math.max(0, at - over)) + d.slice(at); }
    d = d.replace(/^0+/, '');
    right = Math.min(right, d.length);
    const text = d ? fmt(Number(d)) : '';
    if (text !== raw) {
      input.value = text;
      let pos = text.length;
      for (let n = 0; n < right; pos--) if (/[0-9]/.test(text[pos - 1])) n++;
      if (document.activeElement === input) input.setSelectionRange(pos, pos);
    }
    last = d;
    show(valueOf(), over > 0 ? `入力できるのは${MAX_DIGITS}桁までです` : '');
  };
  /* 日本語入力(IME)で変換している間は触らず、確定してから整える */
  input.addEventListener('input', e => { if (!e.isComposing) sync(e); });
  input.addEventListener('compositionend', () => sync());
  /* 入力欄を押したら全体を選ぶ(最初から13桁なので、そのまま打ち直せるように) */
  input.addEventListener('focus', () => setTimeout(() => { if (document.activeElement === input) input.select(); }));
  scr.querySelectorAll('.hm-cand').forEach(b => b.addEventListener('click', () => { input.value = fmt(Number(b.dataset.v)); last = digitsOf(input.value); show(valueOf()); }));
  const ok = () => {
    const v = valueOf();
    if (v < 1) { setErr(input.value.trim() ? '1円以上の金額を入力してください' : '目標金額を入力してください'); input.focus(); return; }
    if (v !== goal) { barFrom = barPct(rateOf(goal)); saveGoal(v); toast('目標金額を変更しました'); }
    closeSheet();
  };
  scr.querySelector('.hm-sh-ok').addEventListener('click', ok);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ok(); } });
}

/* ---- 利用者特典クーポンのシート ---- */
/* 分類の札の色(グルメ=だいだい、旅行=青、健康=緑) */
const CP_CAT = { '旅行': 'tr', '健康': 'hl' };
/* 「D-Port」の「-」で行が分かれないようにする(幅の狭いスマホで「D-」と「Port」に割れて読みにくいため) */
const keepWord = s => esc(s).replace(/D-Port/g, '<span class="hm-nw">D-Port</span>');
function couponSheet() {
  const c = HOME_COUPON;
  const item = (x, i) => {
    const open = shownCodes.has(i);
    return `<li class="hm-cp">
      <span class="hm-cp-cat ${CP_CAT[x.cat] || ''}">${esc(x.cat)}</span>
      <h3 class="hm-cp-ttl">${esc(x.title)}</h3>
      <p class="hm-cp-note">${keepWord(x.note)}</p>
      <button type="button" class="hm-cp-show" data-i="${i}" aria-expanded="${open}" aria-controls="hm-cp-${i}"${open ? ' hidden' : ''}>クーポンコードを表示</button>
      <div class="hm-cp-code" id="hm-cp-${i}"${open ? '' : ' hidden'}><span class="num">${esc(x.code)}</span><button type="button" class="hm-cp-copy" data-code="${esc(x.code)}">コピー</button></div>
    </li>`;
  };
  return sheetShell('hm-csheet', '利用者特典クーポン', `
      <img class="hm-cp-ban" src="src/img/home_coupon.svg" width="324" height="77" alt="D-Port 利用者特典クーポン Special Coupon">
      <p class="hm-cp-term"><span class="hm-nw">配信日 <span class="num">${c.from}</span></span><span class="sep" aria-hidden="true">｜</span><span class="hm-nw">有効期限 <b class="num">${c.until}</b>まで</span></p>
      <ul class="hm-cp-list">${c.items.map(item).join('')}</ul>
      <ul class="hm-cp-notes">${c.notes.map(t => `<li>${keepWord(t)}</li>`).join('')}</ul>
      <button type="button" class="btn btn-white hm-cp-site" data-ext="D-Port 利用者特典サイト">特典サイトで提携先を見る${icon('ext')}</button>`);
}

/* クリップボードに写す(使えない環境では、見えない入力欄を選んで写す) */
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  const ta = document.createElement('textarea');
  ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  ta.remove();
  return ok;
}

function mountCoupon(scr) {
  scr.querySelectorAll('.hm-cp-show').forEach(b => b.addEventListener('click', () => {
    const i = Number(b.dataset.i);
    shownCodes.add(i);
    b.hidden = true; b.setAttribute('aria-expanded', 'true');
    const box = scr.querySelector(`#hm-cp-${i}`);
    box.hidden = false;
    box.querySelector('button').focus({ preventScroll: true });
  }));
  scr.querySelectorAll('.hm-cp-copy').forEach(b => {
    let timer = 0;
    b.addEventListener('click', async () => {
      const ok = await copyText(b.dataset.code);
      toast(ok ? 'クーポンコードをコピーしました' : 'コピーできませんでした。コードを長押しして選んでください');
      if (!ok) return;
      clearTimeout(timer);
      b.textContent = 'コピー済み'; b.classList.add('done');
      timer = setTimeout(() => { b.textContent = 'コピー'; b.classList.remove('done'); }, 2000);
    });
  });
}

/* ---- ⓘ の説明の吹き出し(もう一度押す・ほかの所を押す・縦に動かす・Esc で閉じる) ---- */
function mountTip(scr) {
  const btn = scr.querySelector('.hm-info'), tip = scr.querySelector('#hm-tip');
  const set = open => {
    tip.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    /* 吹き出しの三角を ⓘ の真下に合わせる */
    if (open) tip.style.setProperty('--ax', `${btn.offsetLeft + btn.offsetWidth / 2 - tip.offsetLeft}px`);
  };
  btn.addEventListener('click', () => set(tip.hidden));
  /* 開いている間に吹き出しの外を押したら、閉じるだけにする(カードを押しても、すぐ資産情報へは移らない) */
  scr.addEventListener('click', e => {
    if (tip.hidden || e.target.closest('.hm-info, #hm-tip')) return;
    set(false);
    if (e.target.closest('.hm-cover')) e.preventDefault();
  }, true);
  scr.addEventListener('keydown', e => { if (e.key === 'Escape' && !tip.hidden) { set(false); btn.focus(); } });
  scr.querySelector('.hm-body').addEventListener('scroll', () => { if (!tip.hidden) set(false); }, { passive: true });
}

export function render(sub) {
  const mode = sub[0];
  if (mode && mode !== 'goal' && mode !== 'coupon') return null;
  if (!mode) openedHere = false;
  closing = false;
  const h = loadHide();
  const goal = loadGoal();
  const sheet = mode === 'goal' ? goalSheet(h, goal) : mode === 'coupon' ? couponSheet() : '';
  return {
    key: 'home',
    html: `<section class="scr hm">
      <div class="scr-body hm-body">
        ${totalCard(h)}${goalCard(h, goal)}${linkCard()}${contentCard()}${marketCard()}${noticeCard()}${FOOT}
      </div>
      ${tabbar('home')}
      ${sheet}
    </section>`,
    mount(root) {
      const scr = root.querySelector('.hm');
      /* 目のアイコン: その金額を隠す/出す */
      scr.querySelectorAll('[data-eye]').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.eye; const s = loadHide(); s[k] = !s[k]; saveHide(s);
        scr.querySelector(`[data-box="${k}"]`).classList.toggle('hide', s[k]);
        b.setAttribute('aria-pressed', String(s[k]));
        b.setAttribute('aria-label', `${EYE_WHAT[k]}を${s[k] ? '表示する' : '隠す'}`);
      }));
      /* 変更・バナーからシートを開いたことを覚える(閉じるときに履歴を戻すため) */
      scr.querySelectorAll('[data-sheet]').forEach(a => a.addEventListener('click', () => {
        openedHere = true; returnTo = a.classList.contains('hm-chg') ? '.hm-chg' : '.hm-banner';
      }));
      if (!sheet && returnTo) { scr.querySelector(returnTo)?.focus({ preventScroll: true }); returnTo = null; }
      mountTip(scr);
      /* 目標金額を変えた直後: バーを前の長さから新しい長さへ動かす */
      if (barFrom !== null && !sheet) {
        const bar = scr.querySelector('.hm-bar i'), to = bar.style.width;
        bar.style.transition = 'none'; bar.style.width = barWidth(barFrom);
        bar.getBoundingClientRect();
        bar.style.transition = ''; bar.style.width = to;
        barFrom = null;
      }
      if (sheet) mountSheet(scr);
      if (mode === 'goal') mountGoal(scr, h, goal);
      if (mode === 'coupon') mountCoupon(scr);
    },
  };
}
