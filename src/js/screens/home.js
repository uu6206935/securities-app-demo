/* home.js — ホーム(下のタブ「ホーム」)
   灰色の地に角丸カードを縦に並べる: 資産総額 / 目標金額 / 連携サービス / アプリ限定コンテンツ / マーケット情報
   #/home        ホーム
   #/home/goal   目標金額を選び直すシートを下から出す */
import { tabbar, icon, spark, fmt, signed, esc } from '../ui.js';
import { HOME, INDICES, FX } from '../data.js';

/* ---- この画面だけの状態 ---- */
/* 目標金額(シートで選び直すと変わる。アプリを開き直すと元に戻る)。
   rate は最初だけ参考画像どおりの 80.00%、選び直した後は 資産総額 ÷ 目標 で計算する */
let goal = HOME.goal;
let rate = HOME.rate;
/* シートを画面の中の「変更」から開いたか(閉じるときに履歴を1つ戻すため) */
let openedHere = false;
/* シートを閉じている途中か(決定・✕・Esc を続けて押しても、履歴を2回動かさないため) */
let closing = false;

/* 金額を隠す/出す(資産総額と目標金額で別々。localStorage に覚える) */
const HIDE_KEY = 'dport.home.hide';
function loadHide() {
  try { return { total: false, goal: false, ...JSON.parse(localStorage.getItem(HIDE_KEY) || '{}') }; }
  catch { return { total: false, goal: false }; }
}
function saveHide(h) { try { localStorage.setItem(HIDE_KEY, JSON.stringify(h)); } catch {} }

const MASK = '******';

/* 目のアイコン(参考画像は ui.js のものより太めの線で、瞳は太い輪)。隠しているときは斜線入り(斜線の下はカードの地の色で切る) */
const EYE = '<svg class="ic hm-eye-on" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.7-6.4 10-6.4S22 12 22 12s-3.7 6.4-10 6.4S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
const EYE_OFF = '<svg class="ic hm-eye-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.7-6.4 10-6.4S22 12 22 12s-3.7 6.4-10 6.4S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M4 3.6 20 20.4" stroke="#f5f5f5" stroke-width="4" stroke-linecap="round"/><path d="M4 3.6 20 20.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
function eyeBtn(k, hidden, what) {
  return `<button type="button" class="hm-eye" data-eye="${k}" aria-pressed="${hidden}" aria-label="${what}を${hidden ? '表示する' : '隠す'}">${EYE}${EYE_OFF}</button>`;
}

/* ⓘ(参考画像は ui.js のものより大きく、線が太い) */
const INFO = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 11.2v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.8" r="1.25" fill="currentColor"/></svg>';
/* 鎖(サービス連携のタイル)。かぎ形の輪2つを斜めに絡めた形(まん中が S 字になる) */
const CHAIN = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.6 13.8a4.6 4.6 0 0 1-.5-6.9l3-3a4.6 4.6 0 0 1 6.5 6.5l-2.1 2.1M13.4 10.2a4.6 4.6 0 0 1 .5 6.9l-3 3a4.6 4.6 0 0 1-6.5-6.5l2.1-2.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* 金額: 出しているときの文字と隠したときの「******」を両方置き、カードの .hide で切り替える */
const amt = v => `<span class="hm-v">${v}</span><span class="hm-m" aria-hidden="true">${MASK}</span>`;

/* ---- 1) 資産総額 ---- */
function totalCard(h) {
  const pl = `${signed(HOME.pl, 1)}円 (${signed(HOME.plPct, 2)}%)`;
  const prev = `${signed(HOME.prev, 1)}円 (${signed(HOME.prevPct, 2)}%)`;
  return `<section class="hm-card hm-total${h.total ? ' hide' : ''}" data-box="total" aria-label="資産総額">
    <div class="hm-hd">
      <h2>資産総額</h2>
      <button type="button" class="hm-info" aria-label="資産総額について" data-toast="連携サービスの資産の合計です">${INFO}</button>
      ${eyeBtn('total', h.total, '資産総額')}
    </div>
    <p class="hm-big num">${amt(fmt(HOME.total, 2))}<span class="yen">円</span></p>
    <dl class="hm-rows">
      <div><dt>評価損益</dt><dd class="up num">${amt(pl)}</dd></div>
      <div><dt>前回ログイン日比</dt><dd class="up num">${amt(prev)}</dd></div>
    </dl>
    <p class="hm-date num">${HOME.prevDate}</p>
  </section>`;
}

/* ---- 2) 目標金額 ---- */
function goalCard(h) {
  /* 進み具合のバー: 左の丸い端の分(24px)を足した長さにする(80% のとき参考画像の右端に合う) */
  const bar = Math.max(0, Math.min(100, rate));
  return `<section class="hm-card hm-goal${h.goal ? ' hide' : ''}" data-box="goal" aria-label="目標金額">
    <div class="hm-hd">
      <h2>目標金額</h2>
      ${eyeBtn('goal', h.goal, '目標金額')}
    </div>
    <div class="hm-goal-row">
      <a class="hm-sbtn hm-chg" href="#/home/goal">変更</a>
      <div class="hm-goal-v">
        <p class="hm-gnum num">${amt(fmt(goal))}<span class="yen">円</span></p>
        <p class="hm-rate">達成率 <b class="num">${fmt(rate, 2)}</b> <span>%</span></p>
      </div>
    </div>
    <div class="hm-bar" role="progressbar" aria-label="目標の達成率" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${bar.toFixed(2)}"><i style="width:${bar > 0 ? `calc(24px + (100% - 24px) * ${(bar / 100).toFixed(4)})` : 0}"></i></div>
  </section>`;
}

/* ---- 3) 連携サービス(簡単ログイン) ---- */
function linkCard() {
  return `<section class="hm-card hm-links" aria-label="連携サービス(簡単ログイン)">
    <div class="hm-hd"><h2>連携サービス（簡単ログイン）</h2></div>
    <div class="hm-tiles">
      <button type="button" class="hm-tile hm-dt" data-toast="オンライントレードへ移動します(外部サイト)">
        <span class="hm-dt-logo">大和証券</span><span class="hm-dt-txt">オンライン<br>トレード</span>
      </button>
      <button type="button" class="hm-tile hm-lp" data-toast="DAIWA LIFE PLANへ移動します(外部サイト)">
        <img src="src/img/home_lifeplan.svg" width="60" height="60" alt="DAIWA LIFE PLAN">
      </button>
      <a class="hm-tile hm-svc" href="#/account">${CHAIN}<span>サービス連携</span></a>
    </div>
  </section>`;
}

/* ---- 4) アプリ限定コンテンツ ---- */
function contentCard() {
  return `<section class="hm-card hm-app" aria-label="アプリ限定コンテンツ">
    <div class="hm-hd"><h2>アプリ限定コンテンツ</h2><button type="button" class="hm-ext" aria-label="アプリ限定コンテンツを開く(外部サイト)" data-toast="アプリ限定コンテンツを開きます(外部サイト)">${icon('ext')}</button></div>
    <button type="button" class="hm-banner" data-toast="利用者特典クーポンを開きます(外部サイト)">
      <img src="src/img/home_coupon.svg" width="324" height="77" alt="D-Port 利用者特典クーポン Special Coupon">
    </button>
  </section>`;
}

/* ---- 5) マーケット情報(参考画像はここで切れているので、指数と為替の小さな一覧を補う) ---- */
/* 折れ線は行ごとに形を変える(同じ形が縦に並ぶと作り物らしく見えるため) */
const MARKET = [
  { ...INDICES.find(x => x.name === '日経平均'), span: .6, href: '#/market/index' },
  { ...INDICES.find(x => x.name === 'TOPIX'), s: [0, 1.2, 2, 1.6, 2.8, 3.4, 3, 3.8, 3.5, 3.9, 3.6], span: .6, href: '#/market/index' },
  { ...INDICES.find(x => x.name === 'NYダウ'), s: [0, .8, .6, 1.9, 2.4, 2.1, 3.3, 3.9, 4.4, 4.2, 4.6], span: .6, href: '#/market/index' },
  (f => ({ name: f.pair, time: '11/22 15:15', value: f.bid, chg: f.chg, tone: f.tone, s: f.s, span: 1, href: '#/market/fx' }))(FX.find(x => x.pair === '米ドル/円')),
];
function marketRow(x) {
  const color = x.tone === 'red' ? 'var(--up-line)' : 'var(--down-line)';
  return `<li><a href="${x.href}" class="hm-mrow">
    <span class="nm"><b>${esc(x.name)}</b><small class="num">${x.time}</small></span>
    <span class="sp">${spark(x.s, { w: 58, h: 26, color, span: x.span, width: 1.3 })}</span>
    <span class="vl"><b class="num">${x.value}</b><small class="num ${x.tone === 'red' ? 'up' : 'dn'}">${x.chg}</small></span>
  </a></li>`;
}
function marketCard() {
  return `<section class="hm-card hm-market" aria-label="マーケット情報">
    <div class="hm-hd"><h2>マーケット情報</h2><a class="hm-sbtn hm-watch" href="#/market/watchlist">ウォッチリスト</a></div>
    <ul class="hm-mlist">${MARKET.map(marketRow).join('')}</ul>
    <a class="hm-more" href="#/market/index">マーケット情報をもっと見る${icon('chevr')}</a>
  </section>`;
}

/* ---- 目標金額を選び直すシート ---- */
const CANDS = [
  [1000000, '100万円'], [3000000, '300万円'], [5000000, '500万円'], [10000000, '1,000万円'],
  [20000000, '2,000万円'], [30000000, '3,000万円'], [50000000, '5,000万円'], [100000000, '1億円'],
];
const MAX_DIGITS = 13;
const rateOf = g => (g > 0 ? HOME.total / g * 100 : 0);
/* 目標が今と同じなら、今の達成率(最初は参考画像どおりの 80.00%)をそのまま使う */
const rateFor = v => (v === goal ? rate : rateOf(v));
/* h: 金額を隠しているか。隠している金額はシートの中でも「******」にする(目標の入力欄は空で始める) */
function goalSheet(h) {
  return `<div class="sheet-dim" data-close></div>
  <div class="sheet hm-sheet" role="dialog" aria-modal="true" aria-labelledby="hm-sh-t" tabindex="-1">
    <div class="sheet-grip"></div>
    <div class="hm-sh-head"><h2 id="hm-sh-t">目標金額の変更</h2><button type="button" class="hm-sh-x" data-close aria-label="閉じる">${icon('close')}</button></div>
    <div class="hm-sh-body">
      <p class="hm-sh-note">金額を入力するか、候補から選んでください。</p>
      <label class="hm-sh-field"><input id="hm-goal-in" type="text" inputmode="numeric" autocomplete="off" value="${h.goal ? '' : fmt(goal)}"${h.goal ? ` placeholder="${MASK}"` : ''} aria-label="目標金額(円)" aria-describedby="hm-sh-err"><span>円</span></label>
      <p class="hm-sh-err" id="hm-sh-err" role="alert" hidden>1円以上の金額を入れてください</p>
      <div class="hm-cands">${CANDS.map(([v, l]) => `<button type="button" class="hm-cand${v === goal && !h.goal ? ' on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="hm-sh-rate">資産総額 <b class="num">${h.total ? MASK : fmt(HOME.total, 2)}</b>円 ・ 達成率 <b class="num" id="hm-sh-rate">${fmt(rate, 2)}</b>%</p>
      <button type="button" class="btn btn-red hm-sh-ok">決定する</button>
    </div>
  </div>`;
}

/* シートを閉じる(画面の中から開いたときは履歴を戻す。URL を直接開いたときは置き換える)。
   閉じている途中にもう一度呼ばれても何もしない */
function closeSheet() {
  if (closing) return;
  closing = true;
  if (openedHere) { openedHere = false; history.back(); }
  else location.replace('#/home');
}

/* 入力された文字から数字だけを取り出す(全角の数字は半角にする) */
const digitsOf = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[^0-9]/g, '');

/* シートの中の動き: 入力の整形、候補ボタン、達成率の見込み、決定 */
function mountSheet(scr, h) {
  const sheet = scr.querySelector('.hm-sheet');
  const input = scr.querySelector('#hm-goal-in');
  const err = scr.querySelector('#hm-sh-err');
  const preview = scr.querySelector('#hm-sh-rate');
  /* 目標を隠していて入力欄が空のときは、今の目標のまま(決定しても変えない) */
  const valueOf = () => {
    const d = digitsOf(input.value).replace(/^0+/, '');
    return d ? Number(d) : (h.goal && !input.value.trim() ? goal : 0);
  };
  const show = v => {
    preview.textContent = fmt(rateFor(v), 2);
    scr.querySelectorAll('.hm-cand').forEach(b => b.classList.toggle('on', Number(b.dataset.v) === v && !(h.goal && v === goal)));
    err.hidden = true;
  };
  /* 3桁ごとにカンマを入れ直す。カーソルは右から数えた数字の数で元の位置に戻す。
     13桁を超えたら、いま入れた数字(カーソルのすぐ左)を削る。カンマだけを消したときは、その隣の数字を消す */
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
    show(valueOf());
  };
  /* 日本語入力(IME)で変換している間は触らず、確定してから整える */
  input.addEventListener('input', e => { if (!e.isComposing) sync(e); });
  input.addEventListener('compositionend', () => sync());
  /* 入力欄を押したら全体を選ぶ(最初から13桁なので、そのまま打ち直せるように) */
  input.addEventListener('focus', () => setTimeout(() => { if (document.activeElement === input) input.select(); }));
  scr.querySelectorAll('.hm-cand').forEach(b => b.addEventListener('click', () => { input.value = fmt(Number(b.dataset.v)); sync(); }));
  const ok = () => {
    const v = valueOf();
    if (v < 1) { err.hidden = false; input.focus(); return; }
    if (v !== goal) { goal = v; rate = rateOf(v); }
    closeSheet();
  };
  scr.querySelector('.hm-sh-ok').addEventListener('click', ok);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); ok(); } });
  scr.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
  /* シートの後ろ(カードと下のタブ)には触れないようにし、Tab はシートの中だけを回る */
  scr.querySelectorAll('.hm-body, .tabbar').forEach(el => { el.inert = true; });
  scr.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.isComposing) { closeSheet(); return; }
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button, input')].filter(el => !el.disabled && el.offsetParent);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  sheet.focus({ preventScroll: true });
}

export function render(sub) {
  const mode = sub[0];
  if (mode && mode !== 'goal') return null;
  if (mode !== 'goal') openedHere = false;
  closing = false;
  const h = loadHide();
  return {
    key: 'home',
    html: `<section class="scr hm">
      <div class="scr-body hm-body">
        ${totalCard(h)}${goalCard(h)}${linkCard()}${contentCard()}${marketCard()}
      </div>
      ${tabbar('home')}
      ${mode === 'goal' ? goalSheet(h) : ''}
    </section>`,
    mount(root) {
      const scr = root.querySelector('.hm');
      /* 目のアイコン: その金額を隠す/出す */
      scr.querySelectorAll('[data-eye]').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.eye; const s = loadHide(); s[k] = !s[k]; saveHide(s);
        scr.querySelector(`[data-box="${k}"]`).classList.toggle('hide', s[k]);
        b.setAttribute('aria-pressed', String(s[k]));
        b.setAttribute('aria-label', `${k === 'total' ? '資産総額' : '目標金額'}を${s[k] ? '表示する' : '隠す'}`);
      }));
      scr.querySelector('.hm-chg').addEventListener('click', () => { openedHere = true; });
      if (mode === 'goal') mountSheet(scr, h);
    },
  };
}
