---
name: typescript7はtsc自体は通るがtypescript-eslintとts-jestがブロックする
copyright: © 2026 Schwarzemona All rights reserved.
---

# typescript7はtsc自体は通るがtypescript-eslintとts-jestがブロックする

## 事実

- 2026-12-07 に検証ブランチで typescript 7.0.2 を全 workspace（root/core/gui/vscode/config-types/fetch/llm-info）へ導入し実測した
- **tsc コンパイラ使用系はほぼ無傷**: core の `tsc:check`、vscode の `tsc:check`+`e2e:compile`、llm-info/fetch/config-types の `build: tsc` は全て exit 0
- gui の `tsc:check` のみ 2 件の実エラー: `handleMetaKeyIssues.ts` の `editor.commands.undo/redo` が `SingleCommands` に存在しない（tiptap の型 augmentation 解決が TS7 で厳格化）。history 系 extension の有効化またはキャストで解消可能な軽微なもの
- **typescript-eslint 8.74 は TS7 を明示拒否**: `Error: typescript-eslint does not support TS 7.0.`（peer は `typescript >=4.8.4 <6.1.0`）。core/gui/vscode の eslint が全滅するため lint は使えなくなる
- **ts-jest 29 は起動不可**: `The TypeScript compiler "typescript" (version 7.0.2) does not expose the JavaScript compiler API required by ts-jest`。エラーメッセージ自身が回避策を提示: `@typescript/native` を導入し、ts-jest 側には `@typescript/typescript6` を `typescript` に alias する**二重構成**が必要
- vitest/esbuild 系（gui 413 / vscode 86 / openai-adapters 147 等）は独自変換のため tsc バージョンの影響を受けない
- eslint の peer 競合で `npm install` 自体が ERESOLVE 失敗するため、実測には `--legacy-peer-deps` が必要だった

## 手順・パターン

- TS7 の mainline 導入の前提条件はどちらか: (a) typescript-eslint の TS7 対応版、(b) core/config-yaml の Jest→vitest 移行 + ts-jest の `@typescript/native` 二重構成。どちらも導入は 1 コミット（devDeps 7 行 + lockfile）で試せる
- バージョン試験の手順: 試験ブランチ → shell で package.json の typescript 行だけを JSON 書き換え（diff 1 行/pkg に保つ）→ `--legacy-peer-deps` install → `tsc:check`/`e2e:compile`/jest サンプル/eslint サンプル → `git restore .` + 元ブランチへ戻り `npm install` で node_modules を lock 準拠へ復元
- jest 30 では `--testPathPattern` オプションが削除されており `--testPathPatterns`（複数形）を使う。テスト実行試験でオプション名ミスを TS7 不整合と誤読しないこと

関連: ナレッジ `2026-11-25-coreのjestスイート実行不可とvitestでテストする.md`、`2026-12-01-このforkのテストランナー分担とWindowsで元々失敗するテスト.md`
