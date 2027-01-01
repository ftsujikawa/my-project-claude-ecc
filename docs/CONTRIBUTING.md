# 開発の手引き

準備は [README のセットアップ](../README.md#セットアップ)、コマンドの一覧は [README のコマンド](../README.md#コマンド)を参照してください。

Next.js のコードを書く前に、`node_modules/next/dist/docs/` の該当ガイドを確認してください。このバージョンには、以前と異なる API や規約があります([AGENTS.md](../AGENTS.md))。

## 開発の流れ

1. 失敗するテストを先に書く
2. テストが通る最小限の実装をする
3. 読みやすく整え、下の「変更を送る前の確認」を行う

## テスト

結合テストと E2E テストの前に、`npm run db:up` を実行してください。E2E テストの初回だけ、`npx playwright install chromium` も必要です。

| 種類 | 置き場所 | 用途 |
|---|---|---|
| 単体 | 対象の隣の `*.test.ts`、`*.test.tsx` | 関数や画面の部品。DB は使わない |
| 結合 | 対象の隣の `*.integration.test.ts` | DB やメールを使う処理 |
| E2E | `e2e/*.spec.ts` | 本番ビルドでの利用の流れ |

- 画面の部品のテストは、先頭に `// @vitest-environment jsdom` を書きます。
- 結合テストと E2E テストは `app_test` データベースを使います。なければ自動で作られ、マイグレーションも適用されます。開発用のデータは変わりません。
- 送信したメールは、`test/mailbox.ts` の `receiveMails()` で受け取れます。
- E2E テストはポート 3100 を使うため、開発サーバーを起動したまま実行できます。
- カバレッジは、文、分岐、関数、行のそれぞれで 80% 以上が必要です。

1 つのファイルだけを実行する例:

```bash
npx vitest run src/lib/env.test.ts
npx playwright test e2e/home.spec.ts
```

## DB のテーブルを変更する

1. 認証のテーブルは `src/lib/auth.ts` を変更して `npm run auth:generate` を実行する(`src/db/schema.ts` は直接編集しない)。それ以外は、`src/db/` の定義を編集する
2. 定義のファイルを増やした場合は、`drizzle.config.ts` の `schema` に追加する
3. `npm run db:generate` でマイグレーションを作り、`drizzle/` にできた SQL を確認する
4. `npm run db:migrate` で開発用の DB に適用する

適用済みのマイグレーションは編集せず、新しいものを追加してください。

## ページ、API、環境変数を追加する

- **ログインが必要なページと API:** [README の追加方法](../README.md#ログインが必要なページや-api-の追加方法)に従い、各ページと各 API の中でログインを確認します。
- **Better Auth の機能:** 使う API のパスを `src/lib/auth-handler.ts` に追加します。
- **環境変数:** `src/lib/env.ts` の検証と `.env.example` に追加します。

## コードの書式

ESLint(`npm run lint`)と型検査(`npm run typecheck`)で確認します。自動整形ツール、コミット時の自動チェック、CI は設定していないため、手元で実行してください。

## 変更を送る前の確認

- [ ] `npm run lint` と `npm run typecheck` が通る
- [ ] `npm run test:coverage` と `npm run test:e2e` が通る
- [ ] `.env`、パスワード、鍵が含まれていない
- [ ] 変更したコマンド、環境変数、API を README に反映した
- [ ] コミットメッセージが `<種類>: <説明>` の形になっている(種類は `feat`、`fix`、`refactor`、`docs`、`test`、`chore`、`perf`、`ci`)
