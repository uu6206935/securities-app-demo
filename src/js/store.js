/* store.js — 画面をまたいで覚えておくこと
   お知らせの既読(下のタブ「お知らせ」の数のバッジは、どの画面でもここから数える)と、最後に見たマーケットのタブ、ログインの状態 */
import { NOTICES } from './data.js';

/* 既読と最後のタブは、再読み込みしても残るよう、このタブを閉じるまでブラウザに覚えさせる
   (保存できない設定のときは、開いている間だけ覚える) */
const SS_READ = 'dport.read.v1', SS_MARKET = 'dport.market.v1';
const ssGet = k => { try { return sessionStorage.getItem(k); } catch { return null; } };
const ssSet = (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* 開いている間だけ覚える */ } };

const opened = new Set((() => { try { return JSON.parse(ssGet(SS_READ)) || []; } catch { return []; } })());  // 開いたお知らせの id(既読)
export const isUnread = n => n.unread && !opened.has(n.id);
export const markRead = id => { opened.add(id); ssSet(SS_READ, JSON.stringify([...opened])); };
export const unreadCount = () => NOTICES.filter(isUnread).length;
/* 最後に見たマーケットのタブ(下のタブの「マーケット」で、そこに戻る) */
let lastMarket = /^#\/market\/[a-z]+$/.test(ssGet(SS_MARKET) || '') ? ssGet(SS_MARKET) : '#/market/index';
export const getLastMarket = () => lastMarket;
/* tab はタブの名前('news' など)か、getLastMarket が返した URL。前に覚えていた URL を返す(画面を出せなかったときに元へ戻すため) */
export const setLastMarket = tab => {
  const prev = lastMarket;
  lastMarket = String(tab).startsWith('#/') ? tab : '#/market/' + tab;
  ssSet(SS_MARKET, lastMarket);
  return prev;
};
/* ログアウトしたときに既読を忘れる(最後に見たマーケットのタブも、はじめの「指標・指数」に戻す) */
export const resetRead = () => { opened.clear(); ssSet(SS_READ, null); lastMarket = '#/market/index'; ssSet(SS_MARKET, null); };

/* ---- ログインの状態(main.js が、出してよい画面かを見る) ----
   'out'    … ログアウトした。ログインか新規登録を終えるまで、ログインしてから見る画面は出さず、はじめの画面へ移す
   'in'     … このタブでログインを終えた。ブラウザの戻るで、ログインより前の画面(はじめの画面・ログイン)へ戻らない
   'signup' … 新規登録を終えてログインした(扱いは 'in' と同じ。アカウントのパスキーの一覧に、この端末で作ったパスキーを出す)
   null     … どれでもない(開いたばかり)。URL を直接開けば、どの画面も見られる(画面確認の道具が URL で直接撮るため) */
const SS_AUTH = 'dport.auth.v1', AUTHS = ['in', 'out', 'signup'];
let auth = AUTHS.includes(ssGet(SS_AUTH)) ? ssGet(SS_AUTH) : null;
export const authState = () => auth === 'signup' ? 'in' : auth;
export const signedUp = () => auth === 'signup';
export const setAuth = v => { auth = AUTHS.includes(v) ? v : null; ssSet(SS_AUTH, auth); };

/* ---- ウォッチリスト(マーケットの「ウォッチリスト」タブと、銘柄詳細の☆で共通) ----
   リストは4つ。中身は銘柄コードの並び(並べ替えた順をそのまま覚える)。
   ブラウザに保存して、開き直しても残す(保存できない環境では、開いている間だけ覚える) */
const WL_KEY = 'dport.watch.v1';
const WL_DEFAULT = {
  cur: 0,   // いま表示しているリストの番号
  lists: [
    { name: 'ウォッチリスト1', codes: ['8601', '7203', '6758', '9432', '6701'] },
    { name: '半導体', codes: ['8035', '6857', '6920', '6146', '4063', '6723'] },
    { name: '高配当', codes: ['8306', '8316', '8058', '2914', '9433', '8766'] },
    { name: '米国株', codes: ['AAPL', 'NVDA', 'MSFT', 'AMZN', 'GOOGL', 'TSLA'] },
  ],
};
const wlLoad = () => {
  try {
    const v = JSON.parse(localStorage.getItem(WL_KEY));
    if (v && Array.isArray(v.lists) && v.lists.length) return v;
  } catch { /* 保存できない・壊れているときは最初の中身に戻す */ }
  return structuredClone(WL_DEFAULT);
};
let wl = wlLoad();
const wlSave = () => { try { localStorage.setItem(WL_KEY, JSON.stringify(wl)); } catch { /* 開いている間だけ覚える */ } };
export const watchLists = () => wl.lists;                       // [{ name, codes }, ...]
export const watchCur = () => Math.min(wl.cur, wl.lists.length - 1);
export const setWatchCur = i => { wl.cur = i; wlSave(); };
export const watchCodes = (i = watchCur()) => wl.lists[i]?.codes || [];
export const setWatchCodes = (i, codes) => { wl.lists[i].codes = [...codes]; wlSave(); };
export const renameWatch = (i, name) => { wl.lists[i].name = name; wlSave(); };
/* どれかのリストに入っているか(☆の塗りに使う) */
export const isWatched = code => wl.lists.some(l => l.codes.includes(code));
/* 銘柄詳細の☆を押したとき: どこかのリストに入っていれば全部から外す。入っていなければ、いま表示中のリストの最後に足す。
   足したら true を返す */
export const toggleWatch = code => {
  if (isWatched(code)) { wl.lists.forEach(l => { l.codes = l.codes.filter(c => c !== code); }); wlSave(); return false; }
  return toggleInList(code);
};
/* 決まったリストに足す/外す(銘柄検索の☆)。足したら true を返す */
export const toggleInList = (code, i = watchCur()) => {
  const l = wl.lists[i];
  const has = l.codes.includes(code);
  l.codes = has ? l.codes.filter(c => c !== code) : [...l.codes, code];
  wlSave();
  return !has;
};
export const watchName = (i = watchCur()) => wl.lists[i]?.name || '';
