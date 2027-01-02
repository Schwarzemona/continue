---
name: exportsマップ専用パッケージはIDEのTS解決差で表示エラーになる
copyright: © 2026 Schwarzemona All rights reserved.
---

# exports マップ専用パッケージは IDE の TS 解決差で表示エラーになる

## 事実

- `vscode-languageclient@11.0.0` はルートの `package.json` に `main` や `types` を持たず、`exports` マップ（`"./node": { "types": "./lib/node/main.d.ts", "node": "./lib/node/main.js" }`）のみで型を公開している（`node/` ディレクトリ自体は実在しない）。
- この形式は `moduleResolution: node10` では解決不能である。そのため TypeScript は「型は存在するが現在の `moduleResolution` では解決できない。`node16`/`nodenext`/`bundler` への更新を検討せよ」というエラーを出す。
- 本リポジトリの TypeScript は 6.0.3 でビルド（`tsc:check`）・ESLint 型追跡・テストをすべて通過しているため、これは IDE の TS サーバー（エディタ内蔵の旧世代 = `node10` 解決）のみが発生させる表示上のエラーであり、**ビルド実体には無関係**である。
- 該当する `extensions/vscode/src/activation/languageClient.ts` は、**どこからも import されていない死蔵サンプル**（ファイル冒頭コメントに「別言語サーバーを使うならこの方法」と記載）であり、esbuild のバンドル対象にも含まれない（バンドルは import グラフを追跡するため）。53/72 行目の未使用ヒントも同様にデッドコードである。
- `--moduleResolution node10` を明示的に指定すると、TS 6.0.3 では `TS5107 deprecated` エラーが発生するため、比較検証時は注意が必要である。

## 手順・パターン

- 「IDE にエラーが出るのに `tsc:check` が通る」場合、再現確認は `npx tsc -p <pkg>/ --noEmit` を実行してプロジェクト設定の実結果を確認する。IDE の表示のみであれば、ビルド設定の変更は不要である（表示目的で `moduleResolution` を変更すると、core の glob 込みの `tsconfig` の意味を変えてしまうため危険である）。
- exports マップへの対応有無は `node -e "console.log(require('<pkg>/package.json').exports)"` で即座に確認できる。

関連: ADR 009（bundler 採用）、ナレッジ `2026-12-03-ESLintのPromise警告はvoid前置と同期ラップで解消する.md`
