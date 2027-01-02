---
name: CLIモデル選択時のSelectorフック順序エラー修正
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIモデル選択時のSelectorフック順序エラー修正

## テーマの目的

CLI で `/model` を選択した際に React の「Rendered more hooks than during the previous render」でクラッシュする不具合を修正する。

## テーマのコンテキスト

- 原因は `extensions/cli/src/ui/Selector.tsx` の Rules of Hooks 違反。
- `useMemo` が `if (loading)` / `if (error)` の early return の後ろに置かれていたため、ローディング中のレンダリングではフックが 9 個、読み込み完了後のレンダリングでは 10 個（`useMemo` が追加）となり、フック順序がずれてクラッシュしていた。
- `/model` は `ModelSelector` → `Selector` を描画するため、モデル一覧の読み込み完了時に必ず踏んだ。

## テーマの作業計画

- [x] 原因箇所の特定（Selector.tsx の useMemo の位置）
- [x] useMemo を early return より前へ移動
- [x] 同種パターンの他コンポーネント確認（SessionSelector 等は問題なし）
- [x] リグレッションテスト追加（Selector.test.tsx、loading/error→完了遷移）
- [x] 型チェック・lint・テスト・ビルド実行

## テーマでの問題

- なし（初回原因特定はエラーログのフック一覧から、ローディング中は `useMemo` が呼ばれず、完了後のみ呼ばれる差分を読み取って Selector だと特定できた）

## 問題に対し試行したこと

- 全ソースを useEffectEvent で検索したがヒットせず（Ink/React 内部のフックと判明）、代わりに `/model` 描画経路（ModelSelector → Selector）を追って特定した。

## このテーマで分かった情報

- React のフック順序エラーログの「Previous/Next render」表は、差分になったインデックス（今回の 10 番目 = useMemo）がそのまま原因の手がかりになる。
- `SessionSelector.tsx` は useMemo が early return より前にあり、同じエラーは起きない構造。

## このテーマで新しく決めたこと

- Hook は常に early return より前に置く（Selector 系の loading/error 画面でも例外なし）。
