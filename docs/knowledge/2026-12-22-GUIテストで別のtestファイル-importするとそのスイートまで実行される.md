---
name: GUIテストで別のtestファイル-importするとそのスイートまで実行される
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUIテストで別のtestファイル-importするとそのスイートまで実行される

## 事実

- `gui` の `*.test.ts` が**別の `*.test.ts` を import すると、import された側の `describe` / トップレベル `beforeEach` が import 元ファイルのスコープで登録される**。単独実行時は各ファイルのスイートとして走るため重複しないが、import 元だけを `vitest run` すると取り込んだ側のテストまで実行される
  - 実測: `editToolSessionTitle.test.ts` から `streamResponse.test.ts` の `getRootStateWithClaude` を import した際、`streamResponse.test.ts` の 3 テストが新ファイル内で走り、新ファイルの `beforeEach`（`resolveEditorContent` 等の mock 差し替え）が干渉して 3 件とも失敗した
- 既存の `streamResponse_toolCalls.test.ts` は `getRootStateWithClaude` を `./streamResponse.test` から import しているが、これは「両ファイルを同時に実行する」運用でしか安全でない

## 手順・パターン

- 新しいテストでは他テストファイルの fixture を import せず、`getEmptyRootState()` + モデル設定を自前で持つ（`createMockStore` / `getEmptyRootState` は `src/util/test/mockStore.ts` の非 test ファイルなので安全）
- 共有 fixture が必要な場合は `*.test.ts` ではなく `src/util/test/` 配下など非 test ファイルへ移す（`src/util/test/**` は eslint の `no-explicit-any` 除外対象でもある）
- 取り込みによる失敗の切り分けは「実行されたテスト数が想定より多いか」で行う（`Tests 5 failed (5)` のように内数が膨らむ）

関連: テーマ `archive/2026-12-22-編集でタイトル生成が始まる問題.md`
