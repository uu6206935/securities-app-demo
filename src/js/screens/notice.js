/* notice.js — お知らせ(下のタブ「お知らせ」)
   #/notice       お知らせの一覧(月ごとにまとめる。上の札で 未読・重要・お取引 などに絞り込める。右上で すべて既読)
   #/notice/<id>  その本文(見出し・箇条書き・表と、関連リンク)。
   開いたお知らせは既読にする(store.js で覚える。下のタブのバッジの数も、どの画面でも同じ数になる) */
import { tabbar, icon, esc, toast, goBack, calm } from '../ui.js';
import * as DATA from '../data.js';
import { isUnread, markRead, resetRead, unreadCount } from '../store.js';

const { NOTICES } = DATA;

/* 絞り込みの札。「未読」は分類ではなく、まだ開いていないものだけを出す */
const FILTERS = ['すべて', '未読', '重要', 'お取引', 'メンテナンス', 'キャンペーン', 'サービス', 'マーケット'];
let filter = 'すべて';
const inFilter = n => filter === 'すべて' || (filter === '未読' ? isUnread(n) : n.cat === filter);

/* 一覧から本文へ：行を押して開いた本文には、履歴に「一覧から来た」印(ntList)を付ける。
   印のある本文の「お知らせ一覧に戻る」は、履歴を積まずにブラウザの戻ると同じ動きにする
   (積むと、そのあと端末の戻るで本文に戻ってしまうため)。
   「新しい/古いお知らせ」で移るときは履歴を置き換えて、印も引き継ぐ(何件めくっても、戻る1回で一覧へ戻れる)。
   一覧の縦の位置は、戻ったときに main.js が履歴から元の所を出す */
let openedHere = false, paging = null;

/* ログアウトしたときに、覚えていたこと(既読・絞り込み)を消す(account.js から呼ぶ) */
export function reset() { resetRead(); filter = 'すべて'; }

/* 題が「【」「「」などの始めのかっこで始まるときは、かっこの左の空きのぶん左へ出して、札や日付と左をそろえる */
const hang = t => /^[【「『（〔［〈《]/.test(t);

/* クーポンの中身はホームのクーポンのシートと同じもの(data.js の HOME_COUPON)。無いときは同じ文面で */
const COUPON = DATA.HOME_COUPON || {
  items: [{ title: '提携レストランのお食事代金 10%OFF' }, { title: '提携ホテルの宿泊料金 最大15%OFF' }, { title: '人間ドック・健診の受診料金が優待価格に' }],
  notes: ['クーポンの内容は、お客様によって異なる場合があります。', 'ほかの割引・クーポンとの併用はできません。', '提携先・対象の店舗は、特典サイトでご確認ください。'],
};
/* ---- 本文と関連リンク ----
   body の1つずつが段落など。文字列 = 段落、{h} = 小見出し、{ul} = 箇条書き、{ol} = 手順(番号付き)、
   (箇条書きの1つを [見出し, 説明] にすると、太字の見出しの下に説明を置く。規約の条ごとの改定内容など、説明が長いときに)
   {dl} = 項目と内容の表(金額などいちばん大事な値は **…** で太字に)、{note} = ※の注意書き、{box} = 特に気をつけてほしい一文(枠で囲む)。
   文字の中の {…} はその中で折り返さない(日付などが割れないように)。**…** は太字。
   links は本文の下の「関連リンク」(label の書き方は本文と同じ)。href はアプリの中の画面、ext は外部サイト(共通の「外部サイトへ移動します」を出す) */
const GREET = 'いつもD-Portをご利用いただき、誠にありがとうございます。';
const NOTE = {
  1: {
    body: [GREET,
      'システムメンテナンスのため、ゴールデンウィーク期間中の下記の日時に、D-Portのすべてのサービスを停止いたします。',
      { h: '停止日時' },
      { dl: [['開始', '{2025年5月3日（土）22:00}'], ['終了', '{2025年5月4日（日）6:00}（予定）']] },
      { h: '停止中にご利用いただけないサービス' },
      { ul: ['資産総額・資産一覧などの資産情報の表示', 'マーケット情報（指標・ウォッチリスト・ニュースなど）の表示',
        'オンライントレードなど、連携サービスへの簡単ログイン', '株talk・マーケット動画'] },
      { note: ['※作業の状況により、終了時刻が前後する場合があります。',
        '※大和証券のオンライントレードは、停止時間中も通常どおりご利用いただけます。'] },
      'お客様にはご不便をおかけしますが、何卒ご理解賜りますようお願い申し上げます。'],
    links: [{ label: 'メンテナンス情報（大和証券）', ext: '大和証券ホームページ' }],
  },
  8: {
    body: ['お客様のご注文が約定しましたので、お知らせいたします。',
      { h: '約定の内容' },
      { dl: [['銘柄', 'ソニーグループ（6758）'], ['市場', '東証'], ['取引', '現物売'], ['口座', '特定口座'], ['執行条件', '指値 3,000円（当日中）'],
        ['約定数量', '100株'], ['約定単価', '3,008円'], ['約定金額', '**300,800円**'],
        ['約定日時', '{2025年4月30日（水）}{10:12}'], ['受渡日', '{2025年5月2日（金）}']] },
      { note: ['※約定金額には、手数料・税金は含まれていません。手数料・譲渡益税などを含む精算金額は、取引報告書でご確認ください。',
        '※売却代金は、受渡日にお預り金へ入金されます。'] }],
    links: [{ label: 'ソニーグループの銘柄詳細', href: '#/stock/6758' },
      { label: '取引報告書を見る（オンライントレード）', ext: 'オンライントレード' }],
  },
  2: {
    body: ['D-Portをご利用いただいているお客様に、利用者特典クーポンを配信しました。',
      'グルメ・旅行・健康の3つのジャンルで、提携先でご利用いただける優待をご用意しています。',
      { h: '配信したクーポン' },
      { ul: COUPON.items.map(x => x.title) },
      { dl: [['配信日', '{2025年4月28日（月）}'], ['有効期限', '{2025年6月30日（月）まで}'], ['対象', 'D-Portアプリをご利用のすべてのお客様']] },
      { h: 'ご利用のしかた' },
      { ol: ['ホーム画面の「アプリ限定コンテンツ」のバナーを押します', '使いたいクーポンの「クーポンコードを表示」ボタンを押します',
        'お会計やご予約のときに、提携先にクーポンコードをお伝えください'] },
      { note: COUPON.notes.map(t => '※' + t) }],
    links: [{ label: 'クーポンを見る', href: '#/home/coupon' }, { label: '特典サイトで提携先を見る', ext: 'D-Port 利用者特典サイト' }],
  },
  9: {
    body: ['ご入金を確認しましたので、お知らせいたします。',
      { h: 'ご入金の内容' },
      { dl: [['入金日時', '{2025年4月24日（木）}{13:40}'], ['入金額', '**100,000円**'], ['入金方法', '銀行振替（大和ネクスト銀行）'], ['入金先', 'お預り金']] },
      'ご入金いただいた金額は、すぐにお取引にご利用いただけます。',
      { note: ['※入出金の履歴は、オンライントレードの「入出金明細」でご確認いただけます。'] }],
    links: [{ label: '入出金明細を見る（オンライントレード）', ext: 'オンライントレード' },
      { label: '大和ネクスト銀行の残高を見る', ext: '大和ネクスト銀行' }],
  },
  10: {
    body: [GREET,
      'サービス向上のため、下記の日時に定期システムメンテナンスを行います。メンテナンス中は、D-Portアプリをご利用いただけません。',
      { h: 'メンテナンス日時' },
      { dl: [['開始', '{2025年5月18日（日）1:00}'], ['終了', '{2025年5月18日（日）7:00}（予定）']] },
      { h: 'ご利用いただけないサービス' },
      { ul: ['D-Portアプリのすべての機能', 'D-Portから連携サービスへの簡単ログイン'] },
      { note: ['※作業の状況により、終了時刻が前後する場合があります。', '※メンテナンス中にアプリを開くと、メンテナンス中である旨の画面が表示されます。'] },
      'ご不便をおかけしますが、ご理解とご協力をお願い申し上げます。'],
    links: [{ label: 'メンテナンス情報（大和証券）', ext: '大和証券ホームページ' }],
  },
  4: {
    body: ['マーケット画面の「コンテンツ」タブで、**「株talk」**をご利用いただけるようになりました。',
      '話題の銘柄や株価が動いた理由などをAIにチャットで質問すると、すぐに回答が届きます。',
      { h: 'こんなときに便利です' },
      { ul: ['ニュースで見かけた銘柄の特徴を知りたいとき', '株価が大きく動いた理由を知りたいとき',
        '決算の内容をかんたんな言葉で知りたいとき', '「PER」「配当利回り」などの用語の意味を調べたいとき'] },
      { dl: [['利用料金', '無料'], ['利用時間', '24時間（メンテナンス中を除く）']] },
      { note: ['※AIの回答は情報の提供を目的としたもので、特定の銘柄の売買をおすすめするものではありません。投資に関する最終的なご判断は、お客様ご自身でお願いいたします。',
        '※AIの回答には、誤りや古い情報が含まれる場合があります。'] }],
    links: [{ label: '株talkを開く', href: '#/market/contents/kabutalk' },
      { label: 'マーケット画面の「コンテンツ」を開く', href: '#/market/contents' }],
  },
  11: {
    body: ['最近、大和証券や証券会社をかたる不審なメール・SMS（ショートメッセージ）が多数確認されています。リンクから偽のサイトに誘導し、ログインIDやパスワードなどを盗み取ろうとするものです。',
      { box: '大和証券から、メールやSMSでログインID・パスワード・暗証番号などの入力をお願いすることはありません。' },
      { h: '被害にあわないために' },
      { ul: ['メールやSMSに書かれたリンクからログインしないでください', 'ログインは、D-Portアプリか、ブックマークに登録した大和証券の公式サイトから行ってください',
        'パスワードは、ほかのサービスと同じものを使わないでください', 'パスキーを登録すると、パスワードを使わずに安全にログインできます'] },
      { h: '不審なメールを受け取ったときは' },
      'リンクを開かずに削除してください。万一、偽のサイトでログインIDやパスワードを入力してしまった場合は、すぐに大和証券のコンタクトセンターへご連絡ください。'],
    links: [{ label: 'パスキー認証によるログインについて', href: '#/notice/5' },
      { label: 'セキュリティについて（大和証券）', ext: '大和証券ホームページ' }],
  },
  5: {
    body: ['ver.2.4.0から、D-Portアプリへのログインがパスキー認証に対応しました。',
      'パスキーを登録すると、パスワードを入力することなく、顔認証や指紋認証でかんたん・安全にログインできます。',
      { h: 'パスキーの特長' },
      { ul: ['パスワードを覚えたり、入力したりする必要がありません', 'パスキーは端末の中に保存されるため、偽のサイトで盗まれる心配がありません',
        '顔認証・指紋認証など、端末の画面ロックと同じ方法でログインできます'] },
      { h: '登録のしかた' },
      { ol: ['アカウント画面の「設定一覧」を開きます', '{「パスキー（生体認証）の管理」}を押します', '「パスキーを追加」を押し、画面の案内に沿って顔認証または指紋認証を行います'] },
      { note: ['※パスキーは端末ごとに登録が必要です。機種変更をしたときは、新しい端末であらためて登録してください。'] }],
    links: [{ label: 'パスキー（生体認証）の管理を開く', href: '#/account/passkey' }],
  },
  3: {
    body: ['D-Portアプリの新しいバージョン（ver.2.4.0）を公開しました。',
      { h: '主な変更点' },
      { ul: ['パスキー認証（顔認証・指紋認証）によるログインに対応しました', 'お知らせを「重要」「お取引」などの分類で絞り込めるようにしました',
        '連携サービスの並び順を変えられるようにしました', '資産情報の読み込みを速くしました', '軽微な不具合を修正しました'] },
      { h: '更新のしかた' },
      'App Store（iPhone）またはGoogle Play（Android）で「D-Port」を開き、「アップデート」を押してください。',
      { note: ['※お使いのバージョンは、アカウント画面の「設定一覧」→「アプリについて」で確認できます。', '※ver.2.4.0は、iOS 16以降、Android 10以降でご利用いただけます。'] }],
    links: [{ label: 'アプリについて（バージョン情報）', href: '#/account/about' },
      { label: 'App Store', ext: 'App Store' }, { label: 'Google Play', ext: 'Google Play' }],
  },
  12: {
    body: ['つみたてサービスによる投資信託の買付が完了しましたので、お知らせいたします。',
      { h: '買付の内容' },
      { dl: [['ファンド名', '{iFree 8資産バランス}'], ['口座', 'NISA（つみたて投資枠）'], ['約定日', '{2025年4月10日（木）}'],
        ['買付金額', '**30,000円**'], ['基準価額', '17,856円（1万口あたり）'], ['買付口数', '16,801口'], ['購入時手数料', 'なし'],
        ['次回の買付日', '{2025年5月12日（月）}（予定）']] },
      'つみたての金額や買付日の変更は、オンライントレードの「つみたてサービス」から行えます。',
      { note: ['※基準価額は約定日のものです。', '※買付日（毎月10日）が土日・祝日のときは、翌営業日に買い付けます。'] }],
    links: [{ label: '保有資産の詳細（{iFree 8資産バランス}）', href: '#/assets/a5' },
      { label: 'つみたてサービス（オンライントレード）', ext: 'オンライントレード' }],
  },
  13: {
    body: ['2025年1月〜3月のお取引と、3月末時点のお預り残高をまとめた「取引残高報告書」を電子交付しました。',
      { h: '確認のしかた' },
      { ol: ['オンライントレードにログインします', '「口座情報」→「電子交付書面」を開きます', '「取引残高報告書」を選び、内容をご確認ください'] },
      { note: ['※電子交付した書面は、交付日から5年間ご覧いただけます。', '※内容に相違がある場合は、お手数ですが大和証券のコンタクトセンターまでお問い合わせください。'] }],
    links: [{ label: '電子交付書面を見る（オンライントレード）', ext: 'オンライントレード' }],
  },
  6: {
    /* 改定日と条の番号・見出しは、アプリの中で読める利用規約(account.js / welcome.js の DOCS)の
       「2025年4月15日 改定」と第2条〜第6条に合わせる。改定日はパスキーでのログインを始めた日(お知らせ5)。
       同じ日に改定した「個人情報の取扱いについて」「利用者情報の外部送信について」もここで知らせる */
    body: [GREET,
      'パスキー認証の導入など、新しい機能の追加にともない、「D-Port利用規約」を下記のとおり改定いたします。',
      { dl: [['改定日', '{2025年4月15日（火）}'], ['対象', 'D-Port利用規約']] },
      { h: '主な改定内容' },
      { ul: [['第2条（定義）', '「パスキー」「連携サービス」の定義を追加します。'],
        ['第4条（提供するサービス）', '本アプリでは有価証券の売買注文と出金のお手続きができず、これらはオンライントレードでお手続きいただくことを明記します。'],
        ['第5条（認証情報の管理）', 'ログインに用いる端末とパスキーを、お客様ご自身で管理いただく規定を新設します。'],
        ['第6条（提供する情報）', '本アプリで表示する時価・評価金額などは参考値で、実際の売却金額とは異なる場合があることを明確にします。'],
        'そのほか、条の番号と文言の整理を行います'] },
      '改定日以降にD-Portをご利用いただいた場合は、改定後の利用規約に同意いただいたものとみなします。',
      { h: 'あわせて改定する文書' },
      '同じ{4月15日（火）}に、次の文書もあわせて改定いたします。',
      { ul: [['個人情報の取扱いについて', 'パスキー認証で使う顔や指紋などの生体情報は端末の中だけで処理され、当社が取得・保存しないことを追記します。'],
        ['利用者情報の外部送信について', 'プッシュ通知の配信などで外部へ送信する情報の公表事項を、最新の内容に改めます。']] },
      { note: ['※改定後の利用規約は、アカウント画面の「設定一覧」→「利用規約」でご覧いただけます。',
        '※改定前と改定後の条文の比較（新旧対照表）は、大和証券のホームページに掲載しています。'] }],
    links: [{ label: 'D-Port利用規約を読む', href: '#/account/terms' },
      { label: '個人情報の取扱いについて', href: '#/account/privacy' },
      { label: '利用者情報の外部送信について', href: '#/account/send' },
      { label: '新旧対照表（大和証券ホームページ）', ext: '大和証券ホームページ（D-Port利用規約 新旧対照表）' }],
  },
  7: {
    body: ['本日{3月23日（日）0:00}から実施していたシステムメンテナンスは、予定より早く{6:40}に完了しました。',
      '現在は、すべてのサービスを通常どおりご利用いただけます。メンテナンス中はご不便をおかけし、誠に申し訳ございませんでした。',
      '今後ともD-Portをよろしくお願い申し上げます。'],
    links: [{ label: 'メンテナンスのお知らせ（3月10日）', href: '#/notice/16' }],
  },
  14: {
    body: ['ご保有の債券の利金をお支払いしましたので、お知らせいたします。',
      { h: 'お支払いの内容' },
      /* 額面は資産一覧の詳細(額面 1,000,000円)と同じ。半年分の利金 = 1,000,000円 × 0.1% ÷ 2 = 500円。
         税金は 所得税・復興特別所得税 15.315%(76円)と 住民税 5%(25円)を、それぞれ円未満切り捨て */
      { dl: [['銘柄', '{利付国債(10年) 第358回}'], ['利率', '年0.1％'], ['額面', '1,000,000円'], ['利払日', '{2025年3月21日（金）}'],
        ['税引前利金', '500円'], ['税金', '101円'], ['お受取金額', '**399円**'], ['入金先', 'お預り金']] },
      { note: ['※本来の利払日（3月20日）が祝日のため、翌営業日のお支払いとなりました。',
        '※税金は、所得税・復興特別所得税（15.315％）76円と住民税（5％）25円です。',
        '※次回の利払日は、{2025年9月22日（月）}の予定です（9月20日が土曜日のため）。'] }],
    links: [{ label: '保有資産の詳細（{利付国債(10年) 第358回}）', href: '#/assets/a3' },
      { label: '入出金明細を見る（オンライントレード）', ext: 'オンライントレード' }],
  },
  15: {
    body: ['連携サービスの大和ネクスト銀行で、円定期預金の特別金利キャンペーンを実施しています。',
      { dl: [['期間', '{2025年3月14日（金）}〜{5月30日（金）}'], ['対象', '1年ものの円定期預金（新規のお預け入れ）'],
        ['特別金利', '年0.50％（{税引後 年0.398％}）'], ['お預け入れ', '10万円以上1円単位']] },
      { h: 'お申し込みのしかた' },
      'キャンペーン期間中に、大和ネクスト銀行のアプリまたはWebサイトからお申し込みください。D-Portのアカウント画面の連携サービスから、かんたんにログインできます。',
      { note: ['※金利は年率です。税引後の金利は、20.315％の税金を差し引いて計算しています。', '※キャンペーンは、予告なく終了または内容を変更する場合があります。'] }],
    links: [{ label: 'キャンペーンの詳細（大和ネクスト銀行）', ext: '大和ネクスト銀行' },
      { label: 'アカウント画面の連携サービスを開く', href: '#/account' }],
  },
  16: {
    body: [GREET,
      'システムの機能向上のため、下記の日時にメンテナンスを行います。メンテナンス中は、D-Portアプリをご利用いただけません。',
      { h: 'メンテナンス日時' },
      { dl: [['開始', '{2025年3月23日（日）0:00}'], ['終了', '{2025年3月23日（日）8:00}（予定）']] },
      { h: 'ご利用いただけないサービス' },
      { ul: ['D-Portアプリのすべての機能', 'D-Portから連携サービスへの簡単ログイン'] },
      { note: ['※作業の状況により、終了時刻が前後する場合があります。', '※大和証券のオンライントレードは、メンテナンス中も通常どおりご利用いただけます。'] },
      'ご不便をおかけしますが、ご理解とご協力をお願い申し上げます。'],
    /* このメンテナンスが終わったときのお知らせ(新しい方)へ */
    links: [{ label: 'メンテナンス完了のお知らせ（3月23日）', href: '#/notice/7' }],
  },
  17: {
    /* 番組名・第1回の題・長さは、マーケット動画(data.js の VIDEOS の k0319)と同じ */
    body: ['マーケット画面の「コンテンツ」タブのマーケット動画に、新しい番組**「大和のマーケット解説」**が加わりました。',
      '大和証券のストラテジストやアナリストが、相場を動かすテーマや投資のヒントを、図やグラフを使ってわかりやすく解説します。',
      { dl: [['配信', '週1回程度（不定期）'], ['長さ', '1回 10〜15分程度'], ['第1回', '{決算シーズンに向けて}　{企業業績の見方と注目点}（11分08秒）']] },
      { h: 'ご覧になるには' },
      { ol: ['下のタブの「マーケット」を押します', '上のタブの「コンテンツ」を押します', 'マーケット動画の「大和のマーケット解説」を選びます'] },
      'これまでの「マーケット情報」「週刊株式マーケット」とあわせて、ぜひご覧ください。'],
    links: [{ label: '第1回「決算シーズンに向けて」を見る', href: '#/market/contents/k0319' },
      { label: 'マーケット動画の一覧を見る', href: '#/market/contents' }],
  },
  18: {
    body: ['2024年分の確定申告の期間が近づいてまいりました。大和証券でのお取引に関する確定申告のポイントをご案内します。',
      { dl: [['申告期間', '{2025年2月17日（月）}〜{3月17日（月）}']] },
      { h: '確定申告が必要になる主な場合' },
      { ul: ['一般口座で株式などを売却して、利益が出たとき', '特定口座（源泉徴収なし）で、利益が出たとき',
        'ほかの証券会社の口座と損益を通算したいとき', '上場株式などの売却損を、翌年以降に繰り越したいとき'] },
      { h: '申告に使う書類' },
      '特定口座をお持ちのお客様には、「特定口座年間取引報告書」を電子交付しています。オンライントレードの「電子交付書面」からご確認ください。',
      { note: ['※NISA口座でのお取引は非課税のため、確定申告の必要はありません。', '※税務に関する詳しい内容は、税務署または税理士にご確認ください。'] }],
    links: [{ label: '電子交付書面を見る（オンライントレード）', ext: 'オンライントレード' },
      { label: '確定申告書等作成コーナー（国税庁）', ext: '国税庁ホームページ' }],
  },
};

/* 閉じかっこのすぐ後ろの助詞(」を・）の など)は、かっこと同じ行に置く。
   題や見出しは文節で折り返すので、そのままだと「を公開しました」のように助詞が行の頭に来てしまうため。
   かっこが {…} や **…** の終わりにあるときは、その囲みごと助詞とつなげる。
   かっこの中が12文字までのときは、かっこごとつなげる(「（2025年 / 3月末基準）を」のように中で割れないように) */
const GLUE = /(<(span|b)\b[^>]*>[^<]*[」）』]<\/\2>|[（「『][^（）「」『』<]{1,12}[）」』]|[」）』])([をのにへがはでともや])/g;
const glue = h => h.replace(GLUE, '<span class="nw">$1$3</span>');
/* 本文の文字：{…} は折り返さない、**…** は太字 */
const inline = s => glue(esc(s).replace(/\{(.+?)\}/g, '<span class="nw">$1</span>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'));
/* 題(一覧の行と本文の見出し)。関連リンクの文字は本文と同じ inline で({…} で銘柄名などを割らない) */
const ttl = s => glue(esc(s));
const items = a => a.map(x => Array.isArray(x)
  ? `<li class="nt-li2"><b>${inline(x[0])}</b><span>${inline(x[1])}</span></li>`
  : `<li>${inline(x)}</li>`).join('');
function block(b) {
  if (typeof b === 'string') return `<p>${inline(b)}</p>`;
  if (b.h) return `<h3>${inline(b.h)}</h3>`;
  if (b.ul) return `<ul class="nt-ul">${items(b.ul)}</ul>`;
  if (b.ol) return `<ol class="nt-ol">${items(b.ol)}</ol>`;
  if (b.dl) return `<dl class="nt-dl">${b.dl.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${inline(v)}</dd></div>`).join('')}</dl>`;
  if (b.note) return `<div class="nt-notes">${b.note.map(x => `<p>${inline(x)}</p>`).join('')}</div>`;
  if (b.box) return `<p class="nt-box">${icon('info')}<span>${inline(b.box)}</span></p>`;
  return '';
}
function relLink(l) {
  if (l.href) return `<li><a class="nt-rl" href="${esc(l.href)}"><span>${inline(l.label)}</span>${icon('chevr', 'chev')}</a></li>`;
  return `<li><button type="button" class="nt-rl" data-ext="${esc(l.ext)}"><span>${inline(l.label)}<span class="nt-sr">（外部サイト）</span></span>${icon('ext', 'ext')}</button></li>`;
}

/* 分類の札の色 */
const CAT = { '重要': 'imp', 'お取引': 'tr', 'メンテナンス': 'mt', 'キャンペーン': 'cp', 'サービス': 'sv', 'マーケット': 'mk' };
const catTag = n => `<span class="nt-cat ${CAT[n.cat] || ''}">${esc(n.cat)}</span>`;

function row(n) {
  const un = isUnread(n);
  return `<li><a class="nt-row${un ? ' unread' : ''}" href="#/notice/${n.id}">
      <span class="nt-mark" aria-hidden="true"></span>
      <span class="nt-main">
        <span class="nt-meta">${catTag(n)}<span class="num">${esc(n.date)}</span>${un ? '<span class="nt-sr">未読</span>' : ''}</span>
        <span class="nt-ttl${hang(n.title) ? ' hang' : ''}">${ttl(n.title)}</span>
      </span>
      ${icon('chevr', 'chev')}
    </a></li>`;
}

/* 絞り込みに何もないときの一言(札ごと) */
function empty() {
  const [msg, sub] = filter === '未読' ? ['未読のお知らせはありません', 'すべてのお知らせを確認済みです']
    : filter === 'すべて' ? ['お知らせはありません', '新しいお知らせが届くと、ここに表示されます']
    : [`「${filter}」のお知らせはありません`, '新しいお知らせが届くと、ここに表示されます'];
  return `<div class="nt-empty">
      <span class="nt-empty-ic">${icon('bell')}</span>
      <p>${esc(msg)}</p><p class="sub">${esc(sub)}</p>
      ${filter === 'すべて' ? '' : '<button type="button" class="btn-sm nt-showall">すべてのお知らせを見る</button>'}
    </div>`;
}

/* 一覧の中身：絞り込みに入るものを、月ごとのカードにまとめる */
function listHTML() {
  const shown = NOTICES.filter(inFilter);
  if (!shown.length) return empty() + foot();
  const months = [];
  shown.forEach(n => {
    const [y, m] = n.date.split('/'), key = `${y}年${m}月`;
    if (months.at(-1)?.key !== key) months.push({ key, rows: [] });
    months.at(-1).rows.push(n);
  });
  return months.map(g => `<h2 class="nt-month num">${g.key}</h2><ul class="card nt-list">${g.rows.map(row).join('')}</ul>`).join('')
    + foot();
}
/* 一覧のいちばん下：表示している期間と、通知(プッシュ通知)の設定への入口(アカウントの「通知設定」) */
const foot = () => `<div class="nt-foot"><p>過去90日分のお知らせを表示しています</p>
    <a class="nt-setlink" href="#/account/notify">${icon('gear')}<span>通知の設定</span></a></div>`;

/* 札の文字(未読の札には件数を添える) */
const chip = f => {
  const c = f === '未読' ? unreadCount() : 0;
  return `${esc(f)}${c ? `<span class="nt-fc num">${c}</span>` : ''}`;
};

function listPage() {
  const left = unreadCount();
  return {
    key: 'notice/',
    html: `<section class="scr nt">
      <div class="scr-head nt-head">
        <h1 class="scr-title">お知らせ</h1>
        <button type="button" class="nt-all"${left ? '' : ' disabled'}>すべて既読</button>
        <div class="nt-fwrap"><div class="nt-filters" role="tablist" aria-label="お知らせの分類">${FILTERS.map(f =>
          `<button type="button" role="tab" class="nt-f${f === filter ? ' on' : ''}" aria-selected="${f === filter}" aria-controls="nt-panel"${f === filter ? '' : ' tabindex="-1"'} data-f="${esc(f)}">${chip(f)}</button>`).join('')}</div></div>
      </div>
      <div class="scr-body nt-body"><div class="nt-lists" id="nt-panel" role="tabpanel" aria-label="お知らせの一覧">${listHTML()}</div></div>
      ${tabbar('notice')}
    </section>`,
    mount(root) {
      const sec = root.querySelector('.nt'), body = sec.querySelector('.nt-body'), lists = sec.querySelector('.nt-lists');

      /* 札の列：右端に続きがあるうちは白いぼかしを出す。札を選んだら、その札が見える所まで横にずらす */
      const wrap = sec.querySelector('.nt-fwrap'), bar = sec.querySelector('.nt-filters');
      const fade = () => {
        wrap.classList.toggle('start', bar.scrollLeft <= 1);
        wrap.classList.toggle('end', bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 1);
      };
      /* 端のぼかし(幅24px)に選んだ札がかからないよう、端から32px あけて見せる */
      const reveal = (b, behavior) => {
        const l = b.offsetLeft - 32, r = b.offsetLeft + b.offsetWidth + 32 - bar.clientWidth;
        if (bar.scrollLeft > l) bar.scrollTo({ left: l, behavior });
        else if (bar.scrollLeft < r) bar.scrollTo({ left: r, behavior });
      };
      bar.addEventListener('scroll', fade, { passive: true });
      /* PC ではマウスのホイール(縦回し)でも札の列を横にずらせるようにする */
      bar.addEventListener('wheel', e => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        const x = bar.scrollLeft; bar.scrollLeft += e.deltaY;
        if (bar.scrollLeft !== x) e.preventDefault();
      }, { passive: false });

      /* 札を選ぶ：その分類だけを出して、一覧の一番上から見せる */
      const select = f => {
        filter = f;
        sec.querySelectorAll('.nt-f').forEach(x => {
          const on = x.dataset.f === f;
          x.classList.toggle('on', on); x.setAttribute('aria-selected', on);
          if (on) x.removeAttribute('tabindex'); else x.tabIndex = -1;
        });
        const b = sec.querySelector('.nt-f.on'); if (b) reveal(b, calm() ? 'instant' : 'smooth');
        lists.innerHTML = listHTML();
        body.scrollTop = 0;
      };
      bar.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) select(b.dataset.f); });
      /* キーボード：札の列には選ばれている札でだけ Tab で止まり、←→ Home End でとなりの札を選ぶ */
      bar.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        const tabs = [...bar.querySelectorAll('.nt-f')], n = tabs.length, i = tabs.indexOf(e.target.closest('.nt-f'));
        if (i < 0) return;
        e.preventDefault();
        const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
        select(tabs[j].dataset.f);
        tabs[j].focus({ preventScroll: true });
      });
      lists.addEventListener('click', e => {
        if (e.target.closest('.nt-showall')) { select('すべて'); return; }
        /* 行を押して本文を開いたことを覚える(本文の戻るボタンで使う) */
        if (e.target.closest('.nt-row')) openedHere = true;
      });

      /* すべて既読：未読をまとめて既読にして、点・札の件数・下のタブのバッジを同じ数にそろえる */
      const all = sec.querySelector('.nt-all');
      all.addEventListener('click', () => {
        const un = NOTICES.filter(isUnread);
        if (!un.length) return;
        un.forEach(n => markRead(n.id));
        lists.innerHTML = listHTML();
        sec.querySelector('.nt-f[data-f="未読"]').innerHTML = chip('未読');
        sec.querySelector('.tabbar').outerHTML = tabbar('notice');
        /* 押せなくなる前に、キーボードの位置を選ばれている札へ移しておく(消えると画面の頭に戻ってしまうため) */
        if (document.activeElement === all) sec.querySelector('.nt-f.on')?.focus({ preventScroll: true });
        all.disabled = true;
        toast(`${un.length}件のお知らせを既読にしました`);
      });

      /* 選ばれている札が見える所まで横にずらす */
      const on = sec.querySelector('.nt-f.on');
      if (on) reveal(on, 'instant');
      fade();
    },
  };
}

function detailPage(n) {
  markRead(n.id);
  /* 前後のお知らせは、一覧で選んでいる分類の中で動く。
     「未読」で絞っているとき(開くと未読でなくなる)と、分類に入らないものを直接開いたときは全件で */
  const list = filter !== '未読' && inFilter(n) ? NOTICES.filter(inFilter) : NOTICES;
  const i = list.indexOf(n), prev = list[i - 1], next = list[i + 1];
  /* 一覧の行から開いたか(めくって来たときは、めくる前の印を引き継ぐ)。印は履歴に書くので、戻る・進むで来ても残る */
  const mark = openedHere ? true : paging ? paging.fromList : null;
  if (mark !== null) history.replaceState({ ...history.state, ntList: mark }, '');
  openedHere = false; paging = null;
  const fromList = history.state?.ntList === true;
  const note = NOTE[n.id] || { body: [], links: [] };
  return {
    key: 'notice/' + n.id,
    html: `<section class="scr nt nt-detail">
      <div class="scr-head nt-bar">
        <a class="nt-back" href="#/notice" aria-label="戻る">${icon('chevl')}</a>
        <h1 class="scr-title">お知らせ</h1>
      </div>
      <div class="scr-body nt-body">
        <article class="card nt-art">
          <div class="nt-meta">${catTag(n)}<span class="num">${esc(n.date)} ${esc(n.time || '')}</span></div>
          <h2${hang(n.title) ? ' class="hang"' : ''}>${ttl(n.title)}</h2>
          <div class="nt-text">${note.body.map(block).join('')}</div>
          <p class="nt-sign">大和証券株式会社</p>
        </article>
        ${note.links.length ? `<section class="card nt-rel"><h3>関連リンク</h3><ul>${note.links.map(relLink).join('')}</ul></section>` : ''}
        <nav class="nt-pager" aria-label="前後のお知らせ">
          ${prev ? `<a href="#/notice/${prev.id}" data-page>${icon('chevl')}<span>新しいお知らせ</span></a>` : '<span></span>'}
          ${next ? `<a href="#/notice/${next.id}" data-page><span>古いお知らせ</span>${icon('chevr')}</a>` : '<span></span>'}
        </nav>
        <a class="btn btn-white nt-backbtn" href="#/notice">お知らせ一覧に戻る</a>
      </div>
      ${tabbar('notice')}
    </section>`,
    mount(root) {
      const sec = root.querySelector('.nt-detail');
      /* 「‹」：前の画面へ戻る(このアプリで最初に開いた画面なら、お知らせの一覧へ) */
      sec.querySelector('.nt-back').addEventListener('click', e => { e.preventDefault(); goBack('#/notice'); });
      /* 「お知らせ一覧に戻る」：一覧から来たときはブラウザの戻ると同じ(一覧の縦の位置も戻る)。ほかから来たときは一覧を開く */
      if (fromList) sec.querySelector('.nt-backbtn').addEventListener('click', e => { e.preventDefault(); history.back(); });
      /* 「新しい/古いお知らせ」：履歴を積まずに置き換える */
      sec.querySelectorAll('[data-page]').forEach(a => a.addEventListener('click', e => {
        e.preventDefault();
        paging = { fromList };
        location.replace(a.getAttribute('href'));
      }));
    },
  };
}

export function render(sub) {
  if (!sub.length) { openedHere = false; paging = null; return listPage(); }
  if (sub.length === 1) {
    const n = NOTICES.find(x => String(x.id) === sub[0]);
    if (n) return detailPage(n);
  }
  openedHere = false; paging = null;
  return null;
}
