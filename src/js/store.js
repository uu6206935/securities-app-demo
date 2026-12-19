/* store.js — 画面をまたいで覚えておくこと
   お知らせの既読(下のタブ「お知らせ」の数のバッジは、どの画面でもここから数える)と、最後に見たマーケットのタブ */
import { NOTICES } from './data.js';

const opened = new Set();  // 開いたお知らせの id(既読)
export const isUnread = n => n.unread && !opened.has(n.id);
export const markRead = id => { opened.add(id); };
export const unreadCount = () => NOTICES.filter(isUnread).length;
/* 最後に見たマーケットのタブ(下のタブの「マーケット」で、そこに戻る) */
let lastMarket = '#/market/index';
export const getLastMarket = () => lastMarket;
export const setLastMarket = tab => { lastMarket = '#/market/' + tab; };
/* ログアウトしたときに既読を忘れる */
export const resetRead = () => { opened.clear(); };
