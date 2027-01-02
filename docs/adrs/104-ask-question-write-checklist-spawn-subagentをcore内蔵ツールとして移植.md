---
name: ask-question-write-checklist-spawn-subagentをcore内蔵ツールとして移植
copyright: © 2026 Schwarzemona All rights reserved.
---

# 104 - ask_question / write_checklist / spawn_subagent を core 内蔵ツールとして移植

## 状態

受理済み(2026-12-29)

## 背景

`extensions/cli/src/tools/` の AskQuestion・writeChecklist・Subagent は CLI 固有サービス(QuizService・serviceContainer の権限書き換え・streamChatResponse 再帰)に依存した実装で、VS Code 版(core+GUI)には同等機能がなかった。core へ移植するにあたり、(1) 対話系ツールの実行場所(core+新規プロトコル vs GUI client ツール)、(2) core 側にエージェントループが存在しない点、(3) ツール名の統一、を決定する必要があった。

## 決定

- 3ツールを `BuiltInToolNames` の内蔵ツールとして登録する。名前は `ask_question` / `write_checklist` / `spawn_subagent`(エージェント起動の慣用動詞は spawn。CLI 側文言 "Spawning" とも一致)。
- `ask_question` は **GUI client ツール**として実装する。新 IDE メソッド+QuickPick ではなく、client 編集ツールと同じ `respondImmediately: false` 待機 → `respondToQuestionThunk`(出力確定→accept→`streamResponseAfterToolCall`)で再開する機構を流用し、**プロトコルメッセージの追加は行わない**。待機型だが編集ロック対象にはしないため `INTERACTIVE_CLIENT_TOOLS` として `CLIENT_TOOLS_IMPLS` と分離する。
- `spawn_subagent` は **core 内自己完結ループ**で実装する(`streamChat` + `callBuiltInTool`、最大20往復、完了時に最終回答を一括返却、進捗のリアルタイム配信はしない)。サブエージェントから編集系・対話系・spawn_subagent 自体を除外する。サブエージェントは `modelsByRole.subagent` のモデルで、利用可能名は `ConfigDependentToolParams.subagentModelNames` 経由でツール説明へ動的に埋め込む。
- `write_checklist` は core 実装(Markdown を ContextItem で返すだけ)+GUI の `ChecklistDisplay`(表示専用・一段字下げ)で表示する。
- `getBaseToolDefinitions()` の登録順は GUI 設定一覧の表示順そのものになる。**機能グループのまとまりを保ち、config 依存ツール(doLoadConfig が末尾に後追い追加する rules/skills/spawn_subagent)を割り込まない位置**に新規ツールを追加する規約を、コード内コメントで明文化した。

## 影響

### プラス

- VS Code 版(agent/plan モード)で3ツールが使える。実機で ask_question の回答→自動再開、spawn_subagent の read_file 往復完走を確認済み。
- ask_question は既存の待機・再開機構の流用で、プロトコル・VS Code 拡張側の改変がゼロ。
- サブエージェント実行が core 内で完結するため、CLI 以外のクライアントにも同一実装を提供できる。
- 登録順の規約がコード内コメントになり、GUI 一覧の並び崩れを未然に防げる。

### マイナス

- tool call delta の蓄積処理が GUI 側(`addToolCallDeltaToState`)と core 側(`accumulateToolCallDeltas`)の二重管理になった。
- サブエージェントの進捗は完了まで GUI に見えない(一括返却のため長時間実行中の可視化が弱い)。
- 対話 UX は GUI 実装依存で、client ツール分流のない IDE では ask_question が動作しない。
- サブエージェントには権限判定が効かず内側ツールは自動実行(CLI と同じ前提)。安全策はツール除外リストで担保する。
