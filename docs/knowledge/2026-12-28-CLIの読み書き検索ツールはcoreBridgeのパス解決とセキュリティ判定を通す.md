---
name: CLIの読み書き検索ツールはcoreBridgeのパス解決とセキュリティ判定を通す
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIの読み書き検索ツールはcoreBridgeのパス解決とセキュリティ判定を通す

## 事実

- `extensions/cli/src/coreBridge/paths.ts` が CLI ツールの入力パスを一か所で解決する。
  - `resolveExistingLocalPath(ide, inputPath)`: core の `resolveInputPath` を使い、**さらに `fs.existsSync` を補う**。core は絶対パス・`~`・`file://` で存在確認を省く為、fs を直接使う CLI 側で補わないと「解決できたが存在しない」になる。
  - `resolveWritableLocalPath(ide, inputPath)`: core の `resolveFileUri`（`Write` のように未存在の書き込み先も許す）。
  - どちらも `{ localPath, displayPath }` を返す。`localPath` は fs 用、`displayPath` は `throwIfFileIsSecurityConcern` と表示用。
- セキュリティ判定は **解決後の `displayPath`** に対して `throwIfFileIsSecurityConcern` を呼ぶ。`Read`/`Write` は `preprocess`（preview 段階）と `run`（preprocess を経ない直接呼び）の両方で実施する。
  - `isSecurityConcern` は絶対パスを「直前ディレクトリ名/ファイル名」へ縮めてから `DEFAULT_SECURITY_IGNORE_FILETYPES/DIRS`（`.env*`, `*.key`, `*.pem`, `config.json`, `keys/`, `.ssh/` など）と照合する。深い階層の `<tmp>/dir/.env` も拒否される。
- `executeToolCall`（`extensions/cli/src/tools/index.tsx`）は `toolCall.preprocessResult?.args ?? toolCall.arguments` を `run` へ渡す。preprocess で絶対パスへ正規化しておくと run 側の入力が確定する。
- `Edit` の「編集前に読む」検査は `readFilesSet.has(fs.realpathSync(absolute))`。`Read` は解決後に `fs.realpathSync` したパスを `markFileAsRead` する（解決後のパスをそのまま入れると検査が外れる）。
- `Search` は `runRipgrep`（`spawn("rg", args)`）を使い、パターンは `-e` で渡す。シェル文字列補間は残さない。`prepareQueryForRipgrep`（core と同じ）でクエリを整え、`killAfterLines: maxResults` で打ち切る。長い行は `…(この行は全N文字)` で省略し、無一致時は core の `SEARCH_SCOPE_NOTE` を返す。grep/findstr へのフォールバックは廃止（ツール登録自体が `checkIfRipgrepIsInstalled()` ゲート）。
- `List` は core の `lsToolImpl`（`walkDir`、`overrideDefaultIgnores: ignore()`、200件で切り詰め警告）を使う。model 向けパラメータは `dirpath` のまま、core 側 `dirPath` へ呼び出し直前に写す。
- 読み取りの token 制限は core が `ReadTokenLimitModel = Pick<ILLM, "title" | "contextLength">` を受け、CLI は `coreBridge/chatModel.ts` で供給する。
  - `toReadTokenLimitModel(ModelConfig)`: `title` はトークナイザ選択に使う為、表示名でなくモデルスラグ（`ModelConfig.model`）優先。`contextLength` は `src/util/tokenizer.ts` の `getModelContextLimit`（`defaultCompletionOptions?.contextLength` → 既定値）。
  - `getCliChatModelInfo()` は `serviceContainer.isReady(SERVICE_NAMES.MODEL)` → `getSync(...).value?.model` を見る。`services/index.js` は初期化処理込みで重く tools 層と import 循環になる為使わない。
  - `Read` の判定順は core の token 制限（`contextLength/32`）→ CLI の chars/lines 上限（`parallelToolCallCount` で按分）。供給できない場合は core 側判定が省略される。`extras.llm` は参照時に失敗する Proxy のまま（token 制限の供給と LLM 接続は別）。

## 影響

- CLI の `Read`/`Write`/`List`/`Search` は `~`・`file://`・ワークスペース相対（一意マッチ補完）を受け付ける。旧実装は cwd 相対と `./` 除去のみだった。
- `Write` は `.env` や `keys/` 配下を拒否する（旧実装は無検査）。`List` の出力は「size 付き1段一覧」から「相対パス一覧（200件上限）」へ変わった。
- `Search` の1000字超行は削除でなく省略になる。ripgrep が無い環境では `Search` は元々登録されない。
- core の `readFileImpl` は全文を、`readFileRangeImpl` は要求範囲のスライス結果を token 判定にかける。大きなファイルでも `ReadRange` で範囲を絞れば通る。
- CLI のテストでは `t()` が英語側へ解決される為、日本語の固定文言を expect すると壊れる。core 由来のエラー文言は常に日本語なので照合してよい。

## テスト

- `extensions/cli/src/tools/fsToolParity.test.ts`（絶対パス読み取り、`.env` 拒否、未存在の親への書き込み、`recursive` 一覧、preprocess の解決失敗、読み取り上限の core→CLI 順）
- `extensions/cli/src/tools/searchCode.test.ts`（`formatSearchOutput` の純粋な切り詰めと、ripgrep capability ゲート付きの実検索）
- `extensions/cli/src/coreBridge/chatModel.test.ts`（`toReadTokenLimitModel` と、ModelService 未初期化時の null）
- `countTokensAsync` を経由するテストは `process.env.IS_BINARY = "1"` で同期 encoder に寄せる（非同期 encoder の worker pool がテスト環境で MODULE_NOT_FOUND になる）
