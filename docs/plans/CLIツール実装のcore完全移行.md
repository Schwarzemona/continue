---
name: CLIツール実装のcore完全移行
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIツール実装のcore完全移行

## テーマの目的

`extensions/cli` のツールを、CLI 独自実装から `core/tools` の定義・実装再利用へ寄せ、core に存在しないツールは削除する。

到達点は `extensions/cli/src/tools` のツール定義ファイルを「core の定義・実装を bridge 経由で呼ぶだけ」の形にすること。その前提として、**まず CLI 公開引数名を core 定義へ統一する**方針に改めた（2026-12-31 の棚卸しによる判断変更）。

## テーマのコンテキスト

- `extensions/cli/src/coreBridge/coreTool.ts` が既に core ツールを CLI の `Tool` 形式へ橋渡ししている。
- `ReadRange`, `CountLines`, `CreateDir`, `RemoveFile`, `MoveFile`, `ReadTail`, `GrepFile`, `ReadGrepFile`, `Glob`, Git 系は core 実装へ移行済み。
- `Bash` / `CheckBackgroundJob` は CLI 独自の実行・ジョブ管理に依存している。
- `Diff` と `UploadArtifact` は core に同等のツール定義・実装がない。
- `Search`, `Skills`, `Subagent`, 旧 `BackgroundJobService` / `JobsSelector` の扱いが未決だった。
- `Exit`, `ReportFailure`, `Status` は CLI の agent 運用連携用で core にないが、あなた様の指示で今回は維持する。

## テーマの作業計画

1. `CliIde` が core の端末実行でローカル実行分支へ進むようにする。
2. `createCoreBackedTool` で core 定義の `evaluateToolCallPolicy` と `onPartialOutput` を使えるようにする。
3. `Bash` を core の `run_terminal_command` 定義・実装へ置き換える。
4. `CheckBackgroundJob` を core の `get_terminal_output` 定義・実装へ置き換える。
5. `Read`, `Write`, `Checklist` を core 実装へ寄せる。
6. core 非対応の `Diff` / `UploadArtifact` を削除し、登録・権限・フラグの参照を更新する。
7. 変更した公開ツール名のテストを修正する。
8. 型チェックとツール関連テストを実行する。
9. `Search` を core の `grep_search` へ寄せる。
10. `Skills` を core の `read_skill` 実装へ寄せる。
11. 旧 `BackgroundJobService` を core の terminal state 経由へ置き換える。
12. `Subagent` は core `spawn_subagent` への移行可否を判断して方針を記録する。
13. [x] CLI 公開名 `Bash` を `Terminal` へ改称する（権限設定・UI 表示・テスト・docs 同期。旧 `Bash` / `Bash(...)` は既存設定向けレガシー互換として受理し続ける）。

### 改訂後の作業計画（2026-12-31 棚卸しで確定）

14. [x] 引数名の統一（`Write.content`→`contents`、`Edit.file_path`→`filepath`、`MultiEdit.file_path`→`filepath`、`List.dirpath`→`dirPath`、`Skills.skill_name`→`skillName`、`AskQuestion.options` を必須→任意）
    - 旧引数名は `preprocess` で吸収するレガシーエイリアスとして受理し、新規生成は新名に寄せる（`Bash`→`Terminal` の前例に従う）
    - 2027-01-01 完了。正規化は `tools/argAliases.ts` + `preprocessStreamedToolCalls` の中心機構で実現（詳細は下記）
15. [x] 命名規約の ADR 化 → ADR 118「ツール名と公開引数名はcore基準のsnake_case単一体系で統一する」で決定済み（2027-01-01）
16. [x] core の `dirPath` → `dirpath` 統一（2027-01-01 完了。定義3・実装4・VsCodeIde/CliIde のエージェント向け文言・core/CLI/GUI テスト・`argAliases` の向き反転・`toolArgMappings` 追随）
17. [ ] ツール名の snake_case 単一名前空間への統合（ADR 118 決定3。登録名=core 同一、`displayName` は PascalCase 維持。独立作業として計画的に実施）
18. [ ] `Fetch` の core-backed 化（core 実装が既に 20,000 字で切り詰めており、CLI 側の切り詰めは重複。環境変数による上限上書きと JSDOM の CSS 警告握り潰しの扱いを決めれば 85 行は消える）
19. [ ] `Edit` / `MultiEdit` の core 実装追加（`core/tools/implementations/singleFindAndReplace.ts` / `multiEdit.ts` を新設し、`CLIENT_TOOLS_IMPLS` の扱いを見直す）→ CLI 側は `createCoreBackedTool` へ収束
20. [ ] `AskQuestion` の core 実装追加（`ToolExtras` にユーザー対話の回调を足し、CLI は `QuizService`、GUI は `messenger` を接続）
21. [ ] `Subagent` の core 移行可否の実装判断（`ILLM` アダプタと `modelsByRole` 供給経路。設計判断が重いため単独テーマに切り出す候補）
22. [ ] `createCoreBackedTool` の拡張（宣言的なパス引数解決・プレビューテンプレート・出力切り詰め）で、残る wrapper 20〜160 行を圧縮
23. [ ] 完了時に「core のファイルだけ」の定義（`Exit` / `ReportFailure` / `Status` をどう扱うか）を確定する

## テーマでの問題

- core の `create_new_file` は既存ファイルを上書きしないため、CLI の `Write` 名称と意味をどう扱うか決める必要がある。
- core の `run_terminal_command` は `waitForCompletion` を公開し、CLI 旧 `timeout` 引数と形が違う。
- core の `get_terminal_output` は `toolCallId` を使い、CLI の旧 `job_id` と違う。
- CLI で core のファイル系実装を使うとき、絶対パスの解決と存在検査がツール実装ごとに違う。
- `Diff` / `UploadArtifact` 削除後は、登録名、既定権限、agent file 権限、CLI フラグ、docs、UI 表示名まで同期して消す必要がある。
- CLI の `Search` は行一致 (`path:line:content`) を返していたが、core の `grep_search` は一致ファイル一覧を返す。
- core の `read_skill` は `skillName` を使い、CLI の `Skills` は `skill_name` を維持したい。
- `Bash` を core の `run_terminal_command` へ置いた後も、旧 `BackgroundJobService` と `JobsSelector` が CLI 独自ジョブを見ていた。
- `Subagent` の core 実装は `extras.config.modelsByRole.subagent` の `ILLM[]` を必要とし、CLI ModelService の `BaseLlmApi` / `ModelConfig` と直接接続できない。
- `Bash` の参照はツール登録名だけでなく、`policyWriter`（`Bash(cmd*)` ルール生成）、`ToolResultSummary` の出力判定、shell モード（`!`）の toolCall 名、`bashToolEvents` 系内部名、plan mode の system message 文言、spec docs まで散在していた。
- 中断済みセッションで `TUIChat.tsx` の `bashToolEvents` import が削除中途で残り、未定義参照の型エラーとなっていた。
- 旧引数名の吸収を各ツールの `preprocess` だけに任せると、`validateToolCallArgsPresent`（`tools/index.tsx`）が **raw args に対して必須引数を preprocess より先に検査する**ため、旧名だけの呼び出しは必須検査で弾かれる。
- `permissionsYamlLoader.parseToolPattern` の `toolArgMappings` が `Write/Edit/Read: "file_path"`、`List: "path"` を指していたが、公開パラメータ（`filepath` / `dirPath`）と不一致で、これらのルールは元から一度もマッチしていなかった（既存バグ）。

## 問題に対し試行したこと

- `core/tools/implementations/runTerminalCommand.ts` の LOCAL_ONLY 判定が `ide.getIdeInfo().remoteName` を使うことを確認した。
- `core/tools/implementations/getTerminalOutput.ts` は `processTerminalStates` の内存状態を読むことを確認した。
- `CliIde.getIdeInfo()` を `remoteName: "local"` にして core のローカル `spawn` 分支へ進むようにした。
- `CliIde.writeFile()` で親ディレクトリを再帰作成し、core の `create_new_file` 実行に必要なファイル書き込みを CLI 側で補った。
- `createNewFileImpl` を `resolveInputPath` 経由に変えて、CLI の絶対パス指定で workspace 外一時ディレクトリへ作成できるようにした。
- `readFileImpl` で `ide.fileExists()` を確認し、絶対パスの不存在ファイルでも core 側の `FileNotFound` 相当になるようにした。
- `Diff` / `UploadArtifact` を `allBuiltIns.ts`, `builtInToolNames.ts`, `defaultPolicies.ts`, `index.tsx`, `toolsConfig.ts`, `BaseCommandOptions.ts`, `index.ts`, docs, smoke test, YAML loader, UI summary から削除または `GitDiff` へ寄せた。
- `Search` を `core/tools/definitions/grepSearch.js` と `core/tools/implementations/grepSearch.js` の core-backed ツールへ置き換え、公開引数を `query` / `dirPath` に統一した。
- `Skills` は動的スキル一覧表示は CLI の `loadMarkdownSkills` を残しつつ、実行は core の `readSkillImpl` を使うようにした。
- core の `processTerminalStates` に `command`, `startedAt`, `getRunningProcessCommand`, `getRunningProcessOutput`, `getRunningProcessStartedAt`, `isBackgroundProcessRunning`, `killAllTerminalProcesses` を追加した。
- `extensions/cli/src/coreBridge/terminalJobs.ts` を追加し、TUI のジョブ一覧と exit cleanup を core terminal state へ橋渡しした。
- 旧 `BackgroundJobService` を削除し、`JobsSelector` と `gracefulExit` を core terminal state 基準へ置き換えた。
- CLI typecheck は `extensions/cli/tsconfig.json` が `core/*` を `core/dist/*` へ向けるため、core 変更後は `npm --prefix core run build` が必要であることを確認した。
- 引数名統一では `extensions/cli/src/tools/argAliases.ts` を新設し、`LEGACY_ARG_ALIASES`（toolName → { 正式名: [旧名] }）と `normalizeLegacyToolArgs` を単一の源泉とした。
- `preprocessStreamedToolCalls`（`stream/streamChatResponse.helpers.ts`）で `validateToolCallArgsPresent` の直前に `toolCall.arguments` を正規化して差し替えた。これにより必須検査・権限マッチング（`matchesArguments`）・preprocess・UI 表示のすべてが正規化後の新名で一貫する。
- 各ツールの `preprocess` / 内部ヘルパ（`validateAndResolveFilePath` など）には直接呼び出し（テスト・サービス経由）向けに `args.新名 ?? args.旧名` のフォールバックを残した。
- `permissionsYamlLoader` の `toolArgMappings` を実パラメータ名へ修正（`Write/Edit/MultiEdit/Read: filepath`、`List: dirPath`）。argumentMatches はパターン文字列からパース時に導出されるため、permissions.yaml の保存形式は変わらずユーザー設定を壊さない。
- `GitAiIntegrationService.extractFilePathFromToolCall` の MultiEdit 分岐は preprocess 後の内部キー（`file_path`→`filepath`）に追随（旧キーフォールバック付き）。git-ai フック payload の `tool_input.file_path` は外部契約なので不変。

## このテーマで分かった情報

- 公開ツール名の改称は、登録名変更だけでは完了しない。権限ルール生成（policyWriter）、UI のツール別描画分岐、shell モードの synthetic toolCall、内部イベント名、system message の禁止文言、spec docs まで一括同期が必要。

- core-backed 化だけではツール登録は完結しない。`ALL_BUILT_IN_TOOLS` と `BUILT_IN_TOOL_NAMES` の両方に同一ツール名が無いと、agent file 権限生成テストで欠落が出る。
- CLI の `Write` は core の `create_new_file` として扱うなら、既存ファイル上書きではなく新規作成専用になる。既存編集は `Edit` / `MultiEdit` へ寄せる。
- core の `Read` は絶対パスに対して `resolveInputPath` が URI を返すだけなので、存在検査をしないと Node の `ENOENT` がそのまま出ることがある。
- core の `Bash` は失敗時に例外を throw するのではなく、コンテキストアイテムの失敗状態として出力することがある。テストは `rejects` ではなく失敗文言を確認する形が良い。
- PowerShell 日本語環境ではコマンド未検出文言が `認識されません` / `用語` になるため、テストの失敗判定を英字のみにはしない。
- `Search` は core `grep_search` の `getSearchResults()` が ripgrep 実行を必要とするため、Glob と同じ ripgrep capability ゲートを維持する必要がある。
- core の `read_skill` は `core/config/markdown/loadMarkdownSkills` を使う。CLI 側の動的スキル一覧をモックしても、core 実装側の loader をモックしないとテストが実際のスキルを探す。
- `CheckBackgroundJob` / `Bash` の背面実行は core の `processTerminalStates` が保持するため、CLI 独自 `BackgroundJobService` は不要になる。ただし `JobsSelector` と exit cleanup は別の接続が必要。
- core `Subagent` 実装は core の `ILLM` に対して直接 `streamChat()` する。CLI ModelService が持つ `BaseLlmApi` をそのまま `ILLM` として渡すことはできない。
- 引数改名の真の障壁はツール定義ファイルではなく実行パイプラインの検証順序（raw args への必須検査が preprocess より先）と、権限パターンの引数キー変換表（`toolArgMappings`）だった。
- UI（ToolPreview / ToolResultSummary / ToolCallTitle）はツール引数名に依存しない作りのため、引数改名の影響を受けない。`ToolResultSummary` の `content` はツール出力の props であり引数名ではない。
- `CreateDir` の `dirpath` と `Glob` の `dirPath` は core 定義側の綴りが既に不一致（`createDir.ts` が `dirpath`、`globSearch.ts` が `dirPath`）。綴り体系の統一は ADR（項目15）の判断待ち。
- policyWriter が生成する権限パターンはツール名のみ（Terminal のコマンド除く）で引数キーを埋め込まないため、引数改名は新規ルール生成経路に影響しない。

### 引数名の統一で生じる変更点

- 影響範囲の実測（`extensions/cli/src` 内の出現数）: `file_path` 97、`dirpath` 66、`contents` 50、`skill_name` 10、`dirPath` 66
- docs 側に該当語の出現は 0（docs はツール名のみ言及）
- `permissions.yaml` はツール名と `Terminal(cmd*)` の規則のみで、**引数名は保持していない**。したがって引数改名はユーザー設定を壊さない
- `listFiles.ts` は実行時に `{ dirPath: args.dirpath }` と手組みマッピングしており、これが「wrapper を消せない理由」の実例

### core-backed 化の障壁（ファイル別）

- `edit.ts` / `multiEdit.ts`: core は `SingleFindAndReplace` / `MultiEdit` を `CLIENT_TOOLS_IMPLS`（GUI 実装扱い）に分類し、`core/tools/implementations/` に対応実装が無い。CLI は `core/edit/searchAndReplace/*`（`validateSingleEdit` / `executeFindAndReplace` / `validateMultiEdit`）という**部品のみ再利用し、組み立てを CLI が持つ**
- `askQuestion.ts`: core に定義のみ。`INTERACTIVE_CLIENT_TOOLS` 分類で、ユーザー対話チャネルが `ToolExtras` に無い
- `fetch.ts`: core 実装あり。CLI 側の重複切り詰めと JSDOM 警告抑制のみが残障
- `subagent.ts`: core の `getSpawnSubagentTool` は `GetTool`（async ファクトリ）で `ILLM[]` を要求。CLI の `BaseLlmApi` はそのまま渡せない
- `exit.ts` / `reportFailure.ts` / `status.ts`: core に定義自体が無い（維持決定）

## このテーマで新しく決めたこと

### 2027-01-01 追加（項目22: dirpath 統一の実装）

- core の実装側（`lsTool`/`globSearch`/`grepSearch`）は `args.dirpath ?? args.dirPath` の**過渡的フォールバック**を持つ（コメントに ADR 118 と明記）。撤去時はこの3箇所と `argAliases`、core 定義 `ls` の preprocessArgs、各 preprocess の直接呼び出し向け吸収が一括撤去対象。
- CLI の `List` は正式名が短期間に `dirpath`→`dirPath`→`dirpath` と往復したが、`argAliases` の向き反転だけで追従できた（正式名はスキーマから消えないため新規生成は常に `dirpath`）。
- `SEARCH_SCOPE_NOTE`（無一致時に LLM へ返る案内文）や ripgrep のエラー文言も公開パラメータ名を参照するため随時更新が必要。

### 2027-01-01 追加（ADR 118 による命名の正の確定）

- 綴り体系は**全小連結**（`filepath` / `dirpath`）で確定。core 3定義の `dirPath` は `dirpath` へ修正する（項目22）。
- ツール名は **snake_case 単一名前空間**（core `BuiltInToolNames` が正）へ統合する方針で確定（項目23）。セッション記録の CLI/GUI 相互利用可否が決定の後押しになった。
- **レガシーエイリアス（旧名受理）は恒久規約ではなく移行期の暫定処置**。あなた様の意向で「いつか消すもの」として ADR にもその前提で記録した。

### 2027-01-01 追加（引数名統一の実装方針）

- **レガシー引数エイリアスの単一の源泉は `tools/argAliases.ts`**。正規化地点は `preprocessStreamedToolCalls` の必須検査直前とし、パイプライン全体（検証・権限・実行・表示）を新名で統一する。
- 正規化時は**正式名の値を優先し、旧キーは値を捨てて除去する**（両方渡されたら新名が勝つ）。
- 公開パラメータは正式名のみ露出し、旧名はスキーマから消す（新規生成を新名へ寄せる）。
- `permissionsYamlLoader` の `toolArgMappings` は各ツールの公開引数名と一致させねばならない（不一致のルールは黙って無視される。今回の修正で `Write(...)`/`Read(...)`/`List(...)` パターンが初めて実際に機能するようになった）。

### 2026-12-31 追加（順序の改訂）

- **着手順序は「引数名の統一 → 命名 ADR → core-backed 化」**。名前が異なるままだと core へ実装を移すたびにマッピングを二重に持つことになり、wrapper が消えないため。
- **ツール名の統一（CLI PascalCase と core snake_case の統合）は本テーマでは行わない**。permissions.yaml / agent file / 既定 policy / UI 描画分岐 / system message / docs / テストを巻き込むため、`Bash`→`Terminal` の前例に沿った独立作業として扱う。
- `Write` ↔ `create_new_file` は名前だけでなく意味（新規作成専用）が違うため、改名と設計変更を同時に扱う必要がある。順序の後半に回す。
- 引数改名は既存セッション・モデル出力との互換のため、**旧名は受理・新規生成は新名**の二本立てを基本とする。

### 以前からの決定

- `Exit`, `ReportFailure`, `Status` は core 非対応だが CLI 運用機能として維持する。
- `Diff` と `UploadArtifact` は削除する。git diff が必要な場合は `GitDiff` を使う。
- 公開 CLI 名は `Bash` を `Terminal` に改称し、`CheckBackgroundJob`, `Read`, `Write`, `Checklist` などは維持する。
- core 定義名の `snake_case` は内部の core 定義として使い、CLI 公開名にはしない。
- CLI の `Write` は新規ファイル作成専用とし、親ディレクトリ作成は `CliIde.writeFile()` で認める。
- `Checklist` は core の `write_checklist` を使い、既存 TUI 表示互換のため結果文字列は `Task list status:` を維持する。
- `CheckBackgroundJob` は core-backed として `ALL_BUILT_IN_TOOLS` と `BUILT_IN_TOOL_NAMES` の両方へ登録する。
- `Search` は core の `grep_search` として公開し、一致ファイル一覧を返す。行内容が必要場合は `ReadGrepFile` を使う。
- `Skills` は公開パラメータ `skill_name` を当面維持し、内部で core の `skillName` 引数へ寄せる。
- 旧 `BackgroundJobService` は削除し、ジョブ一覧と exit cleanup は core `processTerminalStates` を使う。
- Ctrl+B の foreground background 化は、core `runTerminalCommandImpl` の timeout 制御と UI 接続が揃うまで当面撤去する。
- `Subagent` は CLI ModelService 側で運用する beta client tool として当面維持する。core `spawn_subagent` への完全移行は `ILLM` 接続が用意できるまで行わない。
- CLI 公開ツール名は `Bash` ではなく `Terminal` とする。core 内部名 `run_terminal_command` は公開名にしない。
- 既存の permissions.yaml 向けに `Bash` / `Bash(...)` はレガシーエイリアスとして受理し続ける（新ルール生成は `Terminal(...)`）。
