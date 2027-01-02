# ADR 046: console.* メッセージは英語原文保持とする

## 状態

受理済み（2026-12-06、ユーザー方針決定により確定）

## 背景

日本語化テーマの一環で GUI 側 console ログ約25箇所を翻訳したが、リポジトリ全体では `console.log/error/warn/debug/info` のメッセージ文字列が約800件存在し、翻訳コストが見合わない。console 出力は開発者向けデバッグ情報であり、エンドユーザーの UI 表示 (showErrorMessage、トースト、tooltip 等) とは性質が異なる。

## 決定

1. `console.log/error/warn/debug/info` のメッセージ文字列は日本語化せず、英語原文を保持する。
2. 第4回合で翻訳した GUI 側 console 約25箇所は全て英語原文へ差し戻す (ユーザーが実施、残存1件 `Auth.tsx` の `Failed to refresh profiles` も assistant が upstream 原文へ復元)。vscode 側 `NextEditWindowManager.ts` の2件も差し戻し済み。
3. 今後の翻訳対象は UI 表示文字列のみ: `show*Message`、tooltip、label、placeholder、CodeLens title、QuickPick、progress title、トースト等。
4. 付随する旧方針 (コメント内ログ・テスト用ファイルのみ保持) は本決定に吸収され廃止。

## 影響

- プラス: 翻訳スコープが UI 文字列に限定され、作業量が大幅に減少。console 検索・他プロジェクトとのログ照合が容易な状態を維持できる。
- マイナス: デベロッパーツール上のログは英語のまま (日本語化の統一感からは外れる)。
- 検証: gui・vscode 全ソーススキャンで日本語化された `console.*` メッセージゼロを確認 (2026-12-06)。

## 関連

- テーマファイル: `.continue/themes/archive/2026-12-06-日本語化.md`
- ADR 023 (CLI 文字列の bilingual 方針。表示層と LLM 向けを分ける観点で整合)
