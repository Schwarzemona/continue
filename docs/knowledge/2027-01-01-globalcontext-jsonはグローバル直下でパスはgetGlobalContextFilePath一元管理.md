---
name: globalContext.jsonはグローバル直下でパスはgetGlobalContextFilePath一元管理
copyright: © 2027 Schwarzemona All rights reserved.
---

# globalContext.jsonはグローバル直下でパスはgetGlobalContextFilePath一元管理

## 事実

- `globalContext.json` の配置場所は `core/util/paths.ts` の `getGlobalContextFilePath()` で一元定義されている。2027-01-01 以降は `~/.continue/globalContext.json`（グローバル直下）。旧 `~/.continue/index/globalContext.json` からは、関数内で「新場所なし && 旧場所あり」のとき `renameSync` による一度きりの自動移行が行われる。
- 実読み書きを行う `core/util/GlobalContext.ts` は常にこの関数を経由するため、配置変更は定義元1箇所の編集で全体へ反映される。
- 関数を迂回してパスを直接ハードコードしている箇所は `extensions/vscode/e2e/TestUtils.ts` の `getGlobalContextFilePath()`（静的メソッド）のみ。ここは `CONTINUE_GLOBAL_DIR` 環境変数から自前構成しているため、配置変更時は同時編集が必要。
- `getIndexFolderPath()` は存在しない場合に mkdir する副作用がある。移行判定のように「パスを構成するだけ」の目的では使わず、旧パスは `path.join(getContinueGlobalPath(), "index", ...)` のように直接構成する。

## テストでの分離

- core の vitest は `core/test/vitest.setup.ts` でワーカー毎（`VITEST_POOL_ID`）に `CONTINUE_GLOBAL_DIR` を一時ディレクトリへ分離しており、`globalContext.json` を触るテストも並列安全。パス系のテストはこの分離済みディレクトリ内で旧・新両パスを操作できる。

## 注意点

- `CONTINUE_GLOBAL_DIR` は `paths.ts` のモジュール読み込み時に解決され定数としてキャッシュされる。テストでこの変更に依存する場合は、`paths.ts` が import される前に env が設定済みである必要がある（core の setupFiles 機構がこれを保証）。
