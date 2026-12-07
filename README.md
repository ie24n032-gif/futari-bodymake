# ふたりのボディメイク

iPhoneのホーム画面に追加して使う、2人用フィットネスPWAです。クラウド同期にはSupabaseを利用します。

## できること
- メールアドレスで新規登録・ログイン
- ルーム作成と8桁招待コードで2人参加（最大2人）
- 同じルーム内でトレーニング記録・体重・ウエスト記録を共有
- 週間プラン、今日のメニュー、進捗チェック
- iPhoneホーム画面追加、基本ファイルのオフラインキャッシュ

## 公開までのセットアップ

### 1. Supabaseを用意
1. https://supabase.com でアカウントを作り、新規プロジェクトを作成。
2. Project Settings → APIから Project URL と anon/public key を取得。
3. `config.js` の `YOUR_SUPABASE_URL` と `YOUR_SUPABASE_ANON_KEY` を置き換える。**service_role keyは絶対に使わない。**
4. SupabaseのSQL Editorで `schema.sql` 全体を実行。
5. Authentication → URL Configurationで、公開後のサイトURLをSite URL / Redirect URLsに登録。
6. まずはメール確認を有効にして運用。確認メールが届くようSMTP設定も確認する。

### 2. Webに公開
静的ファイル一式をHTTPS対応のホスティングへアップロードします（例：Netlify、Vercel、Cloudflare Pages）。`index.html` がサイトの入口です。`config.js`も同じ場所に置きます。
- GitHubへ公開する場合、個人情報やservice_role keyを絶対にコミットしない。
- config.jsに入れるのはSupabaseの公開用anon keyだけ。データ保護はSupabaseのRLSポリシーで行う。
- 公開後にSupabaseのAuthentication URL設定へ本番URLを追加する。

### 3. 2人で使う
1. 1人目がサイトを開き、新規登録→メール認証→ログイン。
2. 表示名を入れて「新しいルームを作る」。8桁コードを相手に共有。
3. 2人目も新規登録→メール認証→ログインし、同じコードで参加。
4. 以降、同じルームの記録が双方に表示されます。

### 4. iPhoneに追加
Safariで公開URLを開く → 共有ボタン →「ホーム画面に追加」→「追加」。

## 現時点の制限・注意
- この配布版は基礎機能を実装したスターターです。自動の体脂肪推定、写真解析、Apple Health連携、プッシュ通知、リアルタイム更新、パスワード再設定UIは未実装です。
- 記録の保存・共有にはインターネット接続が必要です。オフラインキャッシュは画面ファイル用で、オフライン記録の後送信はまだありません。
- ルーム招待コードは共有相手以外に公開しないでください。体重等はプライベート情報です。
- 運動メニューは体力に合わせて回数・時間を減らしてください。痛みやめまいがあれば中止してください。
