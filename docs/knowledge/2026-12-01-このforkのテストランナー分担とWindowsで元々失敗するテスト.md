---
name: このforkのテストランナー分担とWindowsで元々失敗するテスト
copyright: © 2026 Schwarzemona All rights reserved.
---

# このforkのテストランナー分担とWindowsで元々失敗するテスト

## ランナーは vitest 1本

コミット `9027de544`（feat(core,packages): migrate Jest to Vitest）で jest を撤去した。`jest.config.*` は repo に0件、各 `package.json` の jest 依存も消滅済みで、`*.test.ts` を jest で回す運用は存在しない。

## 各ディレクトリの test スクリプトと include

| ディレクトリ                                  | `scripts.test`                            | include                                              | テストファイル                                                                            |
| :-------------------------------------------- | :---------------------------------------- | :--------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| `core`                                        | `vitest run`                              | `**/*.vitest.ts`                                     | `.vitest.ts` 177 / `.test.ts` 0                                                           |
| `gui`                                         | `vitest run`                              | 未指定（既定 `*.{test,spec}.?(c                      | m)[jt]s?(x)`）                                                                            | `.test.ts(x)` 65 |
| `extensions/vscode`                           | `vitest run`                              | `**/*.vitest.ts`                                     | `src/**/*.vitest.ts` 7。`e2e/tests/*.test.ts` 5 は vitest で回らない（`npm run e2e:all`） |
| `packages/config-yaml`                        | `vitest run`                              | `**/*.vitest.ts`                                     | `.vitest.ts` 15                                                                           |
| `packages/openai-adapters`                    | `vitest`（`run` なしで watch 起動に注意） | `src/**/*.test.{ts,tsx}`, `src/**/*.vitest.{ts,tsx}` | `.test.ts` 7                                                                              |
| `packages/fetch`                              | `vitest run`                              | `src/**/*.{test,spec}.?(c                            | m)[jt]s?(x)`                                                                              | `.test.ts` 6     |
| `packages/terminal-security`                  | `vitest run`                              | 未指定（既定）                                       | `.test.ts` 1                                                                              |
| `packages/config-types` / `packages/llm-info` | `echo 'No tests to run'`                  | -                                                    | 0                                                                                         |

- 拡張子が include と不一致だと **vitestは何も実行せず0件で通る**。`core` / `packages/config-yaml` / `extensions/vscode` へ `*.test.ts` を作っても走らない。逆に `gui` / `packages/terminal-security` へ `*.vitest.ts` を作っても既定 include に拾われない
- 設定ファイル: `core/vitest.config.ts`、`gui/vite.config.ts`（`test` ブロック、`environment: "jsdom"`、`globals: true`、`setupFiles: "./src/util/test/setupTests.ts"`）、`extensions/vscode/vitest.config.ts`、`packages/*/vitest.config.ts`。`vitest-node.config.ts` は存在しない
- 移行でテストファイル自体も改名されている（`core/indexing/walkDir.test.ts` → `walkDir.vitest.ts` 等）

## core の vitest 設定

```ts
include: ["**/*.vitest.ts"],
environment: "node",
globals: true,
testTimeout: 10000,
setupFiles: "./test/vitest.setup.ts",
fileParallelism: true,
maxWorkers: "50%",
```

`maxWorkers: "50%"` は fork ワーカーが各プロセスで重いネイティブモジュールを読むためで、既定（論理コア数）ではメモリ逼迫により低速化・ハングする。物理コア相当の50%が実測最速（逐次 198s → 50% 115s）。共有テスト用ディレクトリは `VITEST_POOL_ID` でワーカー毎に一意化されているためファイル単位の並列実行が安全。

`npm run tsc:check` は完走が重い。変更が局所的なら `get_errors` で代替できる。

## 実行コマンド

```powershell
Set-Location core; npx vitest run util/windowsShell.vitest.ts tools/implementations/runTerminalCommand.vitest.ts
Set-Location gui; npm test
```

`cd core && $env:X="true"` は PowerShell の構文エラーになる。文を分離する。

## APIキーを要するテスト

`core/llm/llm.vitest.ts` と `packages/openai-adapters/src/test/main.test.ts` に `IGNORE_API_KEY_TESTS === "true"` のスキップ分岐がある（いずれも vitest）。キー未所持で実行すると `Test suite failed to run: Missing credentials` で suite が起動しない。

```powershell
Set-Location core; $env:IGNORE_API_KEY_TESTS="true"; npx vitest run llm/llm.vitest.ts
```

## Windows環境起因で元々失敗するテスト（本変更・コード起因と混同しない）

- `gui` の `src/components/mainInput/TipTapEditor/utils/renderPromptv1.test.ts`: フルスーツの並列実行時だけ失敗することがある flaky（実行6s超）。**単独実行で通過**。失敗を真の回帰と断定する前に単独実行で再確認する
- `gui` の `src/components` 配下（`npx vitest run src/components`、133本）にもタイミング依存で落ちるケースが混じる。同じコマンドの再実行で全 pass になることを 2026-12-05 に確認済み。ツールバー等の GUI 変更時の切り分けには、対象ディレクトリで2回実行して再現性を先に見る
- 2026-12-02 修正済み（コミット f27bbdb78）: `core` の `indexing/walkDir.vitest.ts` > `should skip symlinks` の `EPERM`（capability 検出でスキップ、ADR 032）／`tools/implementations/resolveWorkingDirectory.vitest.ts` の `file://` URI 解析3ケース（`it.runIf(process.platform !== "win32")` で Unix 限定）／`autocomplete/.../RootPathContextService.vitest.ts` の `ENOPROTOOPT`（fixture で `localPathOrUriToPath()` を追加、実バグ修正）。詳細はナレッジ `2026-12-02-coreのworkspaceDirはURI文字列でpath.join前にlocalPathOrUriToPathが必要.md`

## テストが落ちたときの確認順

1. 対象ファイルが include に合っているか（0件で通っていないか）
2. `IGNORE_API_KEY_TESTS` の要否
3. 上記の既知の環境失敗リストに hit しているか
4. その上でコード起因を疑う

`packages/config-yaml` 編集後は下流が `file:` 参照で dist を見るため、`packages/config-yaml` で `npm run build`（tsc）が必要。ビルドせず core の tsc だけ通すと旧 dist とズレる。

関連: ADR 030 `030-remove-telemetry-and-self-hosted-web-search.md`、ADR 027 `027-terminal-status-three-state-and-windows-tree-kill.md`
