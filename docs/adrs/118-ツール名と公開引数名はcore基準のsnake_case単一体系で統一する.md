---
name: ツール名と公開引数名はcore基準のsnake_case単一体系で統一する
copyright: © 2026 Schwarzemona All rights reserved.
---

# ツール名と公開引数名はcore基準のsnake_case単一体系で統一する

## 状態

受理済み（2027-01-01）

## 背景

CLI と core(および GUI)でツール公開系の命名が三重に不統一だった。

1. **ツール名**: CLI 公開名は PascalCase(`Read`、`List`、`Terminal`)、core の `BuiltInToolNames` と GUI のセッション記録は snake_case(`read_file`、`ls`、`run_terminal_command`)。登録名が異なるため、セッション記録が CLI と GUI で相互に利用できない
2. **引数名**: CLI 独自綴り(`content`、`file_path`、`dirpath`)と core 定義(`contents`、`filepath`、`dirPath`)が異なり、core-backed 化のたびにマッピング wrapper が残る(2027-01-01 の項目14で統一済み)
3. **綴り体系**: core 自体が `filepath`(多数派・全小連結)と `dirPath`(`ls`/`file_glob_search`/`grep_search` の3定義)を混在させていた

命名の正が定まっていないため、core 実装の再利用ごとに二重マッピングが発生し、セッションの可搬性も損なわれている。

## 決定

1. **公開引数名は core 定義と同一命名を正とする**。新規生成は常に正式名へ寄せる
2. **パス系引数の綴り体系は全小連結とする**(`filepath` / `dirpath`)。core の `ls`・`file_glob_search`・`grep_search` が持つ `dirPath` は `dirpath` へ修正する(実装は後続タスク)
3. **ツール名は snake_case の単一名前空間へ統合する**。正は core の `BuiltInToolNames` とし、CLI の登録名(=セッション記録に保存される名前)は core と同一の snake_case とする。PascalCase は `displayName` として UI 表示専用に残す(表示文言は変更しない)
4. **レガシーエイリアス(旧 PascalCase ツール名・旧引数名の受理)は決定事項ではなく移行期の暫定処置とする**。既存の permissions.yaml・旧セッション・モデルの旧式出力を壊さないための緩衝期間のみ存在し、将来的には完全撤去することを前提とする。撤去時期・条件はこの ADR では定めない

## 影響

**プラス**

- セッション記録・ツール名・引数名が CLI / GUI / core で完全相互運用になる
- `createCoreBackedTool` の名前マッピングが不要になり、wrapper が消える
- 命名の正が一文で規定され、今後の core-backed 化(項目16〜19)の判断基準が固定される

**マイナス**

- ツール名統合は権限ルール(`parseToolPattern`/`policyWriter`)・UI 描画分岐・shell モード・system message・docs・テストの一括同期を要する大規模変更となる(`Bash`→`Terminal` の前例で実測済み)
- 緩衝期間中は旧名受理のコード(`argAliases.ts` 等)が併存し、撤去まで二重の名前体系が実態として残る
- `Write`→`create_new_file` など、改名と同時に意味(新規作成専用)の差異が露出するツールがある
