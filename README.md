# My Project

メールアドレスとパスワードで利用する、認証機能付きの Web アプリです。認証機能は段階的に実装しており、現在は**フェーズ 2(認証基盤)まで完了**しています。登録やログインの API は動きますが、画面はまだありません。

## 構成

| 項目 | 採用技術 |
|---|---|
| アプリ | Next.js、React、TypeScript |
| 認証 | Better Auth |
| DB | PostgreSQL 18、Drizzle ORM |
| テスト | Vitest、Playwright |

## セットアップ

Node.js 24.15 以降と、起動済みの Docker が必要です。

1. 依存パッケージを入れる

   ```bash
   npm install
   ```

2. 環境変数のファイルを作る

   ```bash
   cp .env.example .env
   ```

   `.env` の空欄を、次のコマンドで生成した値で埋めます。

   | 変数 | 生成コマンド |
   |---|---|
   | `POSTGRES_PASSWORD` | `openssl rand -hex 24` |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |

   `.env` には機密情報が入るため、コミットしないでください(Git の対象外に設定済みです)。

3. ローカル DB を起動し、テーブルを作る

   ```bash
   npm run db:up
   npm run db:migrate
   ```

4. 開発サーバーを起動し、<http://localhost:3000> を開く

   ```bash
   npm run dev
   ```

必須の環境変数が足りない、または不正な場合、サーバーは内容を表示して終了します。本番用ビルドにも同じ環境変数が必要です。

## コマンド

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーの起動 |
| `npm run build` | 本番用ビルド |
| `npm run start` | ビルド済みアプリの起動 |
| `npm run lint` | 静的解析 |
| `npm run typecheck` | 型検査 |
| `npm run test:unit` | 単体テスト(DB 不要) |
| `npm run test:integration` | 結合テスト(DB が必要) |
| `npm run test:coverage` | 単体・結合テストとカバレッジ(80% 以上が必須) |
| `npm run test:e2e` | 本番ビルドでの E2E テスト |
| `npm run db:up` | DB の起動 |
| `npm run auth:generate` | 認証設定から `src/db/schema.ts` を生成 |
| `npm run db:generate` | テーブル定義からマイグレーションを生成 |
| `npm run db:migrate` | マイグレーションの適用 |
| `npm run db:down` | DB の停止(データは残る) |

E2E テストの初回実行前に、`npx playwright install chromium` が必要です。

## ファイル構成

| パス | 役割 |
|---|---|
| `src/app/` | 画面 |
| `src/db/client.ts` | DB への接続 |
| `src/db/schema.ts` | テーブル定義(自動生成のため直接編集しない) |
| `drizzle/` | マイグレーション |
| `src/lib/auth.ts` | 認証の設定 |
| `src/app/api/auth/` | 認証の API |
| `src/proxy.ts` | ページ表示時の JWT の更新(アクセス制御ではない) |
| `src/lib/env.ts` | 環境変数の検証 |
| `src/lib/startup.ts` | 設定に不備があるときの終了処理 |
| `src/instrumentation.ts` | サーバー起動時に一度だけ実行される処理 |
| `e2e/` | E2E テスト |
| `test/` | テスト用 DB の準備と補助関数 |
| `compose.yaml` | ローカル DB の定義 |

単体・結合テストは、対象と同じ場所に `*.test.ts`、`*.integration.test.ts` として置きます。結合テストと E2E テストは、開発用とは別の `app_test` データベースを自動で作って使います。

## 実装の進み具合

| フェーズ | 内容 | 状態 |
|---|---|---|
| 1. 土台作り | アプリの雛形、テスト環境、ローカル DB、環境変数の検証 | 完了 |
| 2. 認証基盤 | DB のテーブル、JWT の発行、検証、再発行 | 完了 |
| 3. 登録、ログイン、ログアウト | 画面、入力検証、セッションの削除 | 未着手 |
| 4. アクセス制御 | 未ログイン時の拒否、重要操作での DB 確認 | 未着手 |
| 5. メール確認 | 送信処理の共通化、確認リンク | 未着手 |
| 6. パスワードリセット | 再設定リンク、全セッションの失効、申請回数の制限 | 未着手 |
| 7. 仕上げ | レート制限、CSRF 対策、鍵の交換手順、セキュリティレビュー | 未着手 |

### フェーズ 1 で行った手順

1. Better Auth の公式ドキュメントで、JWT とセッションの仕様を確認した
2. `create-next-app` で雛形を作り、Git リポジトリを初期化した
3. Better Auth、Drizzle、Zod、Vitest、Playwright を追加した
4. Docker Compose でローカル DB を用意した
5. テストを先に書き、環境変数の検証、起動時の終了処理、DB 接続を実装した
6. 静的解析、型検査、全テスト、設定に不備がある状態での起動を確認した
7. コードレビューを行い、DB の起動判定と静的解析の対象を修正した

### フェーズ 2 で行った手順

1. JWT の発行、検証、再発行のテストを先に書き、テスト専用の DB を用意した
2. Better Auth を設定し、認証 API を追加した
3. 公式 CLI でテーブル定義を、Drizzle でマイグレーションを生成した
4. ページ表示時に JWT を更新する `src/proxy.ts` を追加した
5. 改ざん、`alg: none`、別の鍵、期限切れ、失効後の JWT が拒否されることを確認した
6. コードとセキュリティのレビューを行い、Cookie を含む応答のキャッシュ禁止、ログの機密情報の除去、本番での `https://` の必須化、DB の待ち時間の制限を加えた

## 認証の設計

- 期限 5 分の JWT を HttpOnly Cookie に保存する
- 期限が切れたら、DB のセッション(7 日)が有効な場合だけ再発行する
- 署名と検証には、アプリ内の 1 つの秘密の鍵(`BETTER_AUTH_SECRET`)を使う
- ログアウトやリセットの後も、発行済みの JWT は最大 5 分間、通常のページで有効。重要な操作では DB も確認し、即時に拒否する
- ページの表示中は Cookie を更新できないため、`src/proxy.ts` で更新する
- JWT は暗号化されない。Better Auth の仕様により、メールアドレス、名前、IP アドレス、セッショントークンなども含まれるため、値をログや外部に出さない

対象外: ソーシャルログイン、多要素認証、権限管理、別サーバーとの認証連携

### 本番公開前に必要な対応

- **`BETTER_AUTH_URL` を `https://` にする:** `localhost` を除き、`http://` では起動しません。
- **クライアントの IP アドレスを正しく判定する:** レート制限は `X-Forwarded-For` を使うため、アプリを直接公開すると偽装で回避されます。このヘッダーを上書きするリバースプロキシの後ろに置き、Better Auth の `advanced.ipAddress` を構成に合わせて設定します。

### テストで確認すること

次の 2 点は公式ドキュメントに記載がないため、テストで確認します。

- 署名鍵を交換した後、古い鍵で発行した JWT がどう扱われるか
- パスワードリセットのリンクが一度しか使えないか

## 環境についての補足

- **DB の変数名が `APP_DATABASE_URL` なのはなぜか:** シェルで設定した変数は `.env` より優先されます。一般的な `DATABASE_URL` だと、別プロジェクトの DB に接続するおそれがあるためです。
- **DB のポートが 5433 なのはなぜか:** 標準の 5432 を使う、ほかの PostgreSQL との衝突を避けるためです。
- **DB のイメージ:** Docker Hub にログインせずに取得できるよう、AWS の公開レジストリにある公式イメージの複製を使います。
- **`npm audit` の警告:** `drizzle-kit` が使う古い esbuild により、中程度の警告が 4 件出ます。`npm audit fix --force` は `drizzle-kit` を大幅に古い版へ戻すため、実行しないでください。
