---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 085: ESLint 設定は recommended プリセット基盤とし深刻度はプリセット既定に従う

## 状態

受理済み（2026-12-24）。設定構成に関する限り ADR 033 の前提（移行前厳格さのルール単位維持・warn→error 昇格）を置き換える。合格条件（`--max-warnings 0` の行方）は本 ADR では扱わず、追って決める。

## 背景

- 過去テーマ「リントエラー」(2026-11-30) で recommended 群の暗黙有効化により 2000 件超の違反が露出し、「recommended 群は適用しない。厳格化はルール単位」という手動列挙（全 error 化）へ退避した
- 「リントチェックの段階的厳格化」で 29 ステージ・約 2000 件を解消した結果、手動列挙は recommended + 型情報使用群とほぼ等価になった。しかしプリセットの warn 既定値すら error に昇格しており、プリセットの意味と相容れない
- 手動列挙は ESLint / typescript-eslint のメジャーでのルール追加・削除を追いかけられず、`@eslint/js` の hoisting 版ずれ（core に v8 が混入）も発覚した
- 置き換えの実測: core 47 error / gui 12 error + 66 warn / vscode 13 error（コミット `76284abbb`）。`recommendedTypeChecked` へ拡張すると +3400 件（`no-unsafe-*` 群 2904 等）で、`no-explicit-any` のファイル単位除外（any 宣言の許容方針）と両立しない

## 決定

1. 3 パッケージの `eslint.config.mjs` は `js.configs.recommended` + `...tseslint.configs.recommended`（gui は `reactPlugin.configs.recommended` も）を基盤とする。深刻度はプリセット既定に従い、**warn を error へ昇格しない**
2. 型情報を使う recommended-type-checked 群 15 ルール（`no-floating-promises` 等）のみルール単位で明示有効化する。`recommendedTypeChecked` プリセット自体は採用しない（any 許容方針と衝突、実測 +3400）
3. プリセット外に保持するのは `@typescript-eslint/no-explicit-any` のファイル単位除外、gui の `no-barrel-files`、`@typescript-eslint/no-unused-vars` の `_` 接頭辞除外オプション（コードベース全体の慣習の明文化。削除で計386件の新規違反）のみ
4. 固有名義の stricter ポリシー（ban-ts-comment の理由コメント必須、サイズ上限 `complexity`/`max-*`、`eqeqeq`、`no-negated-condition`、`no-throw-literal`、`no-shadow`、stylistic/strict 系）は手放す
5. `@eslint/js` は 3 パッケージの devDependency に直接宣言する（hoisting 版ずれの防止）

## 影響

- プラス: 設定が上流エコシステムと同一の基盤になり、メジャーアップグレードで recommended の新規ルールが自動的に取り込まれる。config の手動列挙が消え保守コストが下がる
- プラス: プリセットの意味（既定深刻度の尊重）と設定が一致し、warn/error の階層が復元される
- マイナス: 置き換え直後のベースラインは lint 不合格（error 計72件）。次ステージ「plain recommended のエラー解消」で 0 にするまで CI は落ちる
- マイナス: gui の warn 66 件（うち 27 は `react/` プレフィックス disable コメントの Unused directive）が ADR 033 の「警告0」合格条件と正面衝突する。`--max-warnings 0` の削除（ratchet 等を含む）は別 ADR で決着するまで不合格が続く
- マイナス: `@ts-expect-error` の理由必須、サイズ上限などの stricter ポリシーは失われる
- マイナス: `recommendedTypeChecked` の利点（`no-unsafe-*` による any 流布の検出）は当面諦める
