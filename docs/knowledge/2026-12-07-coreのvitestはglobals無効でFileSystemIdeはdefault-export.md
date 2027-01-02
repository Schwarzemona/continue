# core の vitest は globals 無効で FileSystemIde は default export

2026-12-07 実測（`git_*` ツールのテスト新設時の初回失敗2件）。

## 失敗パターン

- `ReferenceError: test is not defined` — `core/vitest.config.ts` が `globals: false`。各テストファイルで `import { describe, expect, test } from "vitest";` が必須（gui 側の vitest と設定が異なる）
- `SyntaxError: The requested module '../../util/filesystem' does not provide an export named 'FileSystemIde'` — `core/util/filesystem.ts` の `FileSystemIde` は **default export**。`import FileSystemIde from "../../util/filesystem";` で読む
- 実行は `cd core; npm run vitest -- tools/implementations/git`（`npx jest` で core スイートを実行すると `test/jest.setup-after-env.js` の node-fetch ESM で失敗する。Jest 系は `npm test -- <path>` を使う）。`fileParallelism: false`

## IDE モックの定型

tool extras の最小形（model 選択を null にして token 検証をスキップする）:

```ts
import FileSystemIde from "../../util/filesystem";

function makeExtras(root?: string): ToolExtras {
  return {
    ide: new FileSystemIde(root ?? process.cwd()),
    config: { selectedModelByRole: { chat: null } },
  } as unknown as ToolExtras;
}
```

git 系のように `ide.subprocess` を呼ぶ実装の単体テストは、`ide` の自前モック（`subprocess` / `getWorkspaceDirs` / `writeFile` / `removeFile`）で呼び出し順とコマンド文字列を記録し、`import { commitWithMessageFile } from "./git";` で file 経由コミットまで検証した（`gitTestMocks.ts`）。実リポジトリへの書き込み系（write スイート）は `*.integration.vitest.ts` に分け、一時リポジトリで `git -c user.name=continue-test -c user.email=continue-test@example.com` を明示して実行する
