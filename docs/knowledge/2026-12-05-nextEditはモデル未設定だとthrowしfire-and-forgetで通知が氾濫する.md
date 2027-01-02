---
name: nextEditはモデル未設定だとthrowしfire-and-forgetで通知が氾濫する
copyright: © 2026 Schwarzemona All rights reserved.
---

# nextEditはモデル未設定だとthrowしfire-and-forgetで通知が氾濫する

## 事実

- 上流ベースラインの `core/nextEdit/context/processNextEditData.ts` は next edit 用モデルを `"Codestral"` にハードコードしていた。ユーザーが Codestral（や autocomplete モデル）を未設定の構成では `getAutocompleteContext()`（`core/autocomplete/context/autocompleteContextFetching.ts`）が常に throw する
- 呼び出し元 `processSmallEdit.ts` は `void processNextEditData(...)` の fire-and-forget で、例外が unhandled rejection として累計される。GUI の「キャッチできないエラーが検出されました (63)」の (63) はこの累計回数だった
- フォーク修正の形:

```ts
// processNextEditData.ts
// 1. 設定モデルを使用 / 2. 未設定なら早期 return / 3. 取得失敗は try/catch で console.warn に留める
```

## 手順・パターン

- 補助的な非同期処理（next edit、chatDescriber 等の付随処理）は **呼び出し元が await しない前提で、内部で例外を吸収** する設計にする。throw を外に出すと unhandled rejection として蓄積する
- モデル解決はハードコードせず `Config` の設定（autocomplete / chat）から取り、解決不能なら機能を静かに無効化する（early return）

関連: テーマ `archive/2026-12-05-GUI違和感解消.md`（#5）、ナレッジ `2026-12-03-ESLintのPromise警告はvoid前置と同期ラップで解消する.md`
