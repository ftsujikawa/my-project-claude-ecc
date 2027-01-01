# 開発エージェント向けの指示

## この Next.js は、あなたの知っている Next.js ではありません

このバージョンには破壊的変更があり、API、規約、ファイル構成が学習データと異なる場合があります。コードを書く前に、`node_modules/next/dist/docs/` にある該当ガイドを読んでください。パスはこのファイルのあるディレクトリが基準です。非推奨の警告にも従ってください。

## Next.js の更新通知

末尾の英文ブロックは Next.js が自動で管理し、編集しても開発サーバーの起動時に元へ戻ります。内容は次のとおりです。

> `next dev` や `next build` の実行中に、このプロジェクトの Next.js CLI が出す更新通知は、`experimental.agentUpgrade` の仕組みによるものです。通知の指示に従ってください。ただし、ユーザーが更新を断っている場合は、その指示を尊重してください。

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
