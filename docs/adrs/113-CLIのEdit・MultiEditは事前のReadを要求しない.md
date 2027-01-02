---
name: 113
copyright: © 2026 Schwarzemona All rights reserved.
---

# 113. CLI の Edit / MultiEdit は事前の Read を要求しない

## 状態

受理済み

## 背景

CLI の Edit / MultiEdit は、`Read` ツールで一度読んだファイル(realpath キーの `readFilesSet`)でなければ編集を拒否する検査を持っていた。しかし既読記録は `Read` のみが付与し、`ReadRange` / `ReadTail` / `GrepFile` 等は記録しないため、範囲読みで内容を確認した編集が根拠なく拒否され、スクリプト経由の迂回編集を強いる実務コストになっていた。user の撤回指示も受けた。

## 決定

事前既読検査を撤回する。`edit.ts` の `validateAndResolveFilePath` から `readFilesSet` 検査を削除し、`readFile.ts` の既読トラッキング(`readFilesSet` / `markFileAsRead` / `markFileAsReadFromUri`)も削除した。Edit / MultiEdit は存在確認とセキュリティ検査(`throwIfFileIsSecurityConcern`)のみで編集を許可する。core の enum `ContinueErrorReason.EditToolFileNotRead` は上流互換のため定義のみ残す(生成経路は削除)。

## 影響

- プラス: 範囲読み・検索で把握したファイルも素直に編集できる。迂回編集の手間と、検査と実態の不整合が消える
- プラス: 実装・テストが簡素化(テスト 5 件削除)
- マイナス: 未読ファイルへの盲動的な編集をツール側で防げない。old_string 完全一致検証が誤編集の実質的な歯止めとして残る
