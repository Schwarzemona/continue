# ADR 010: gui の Tailwind 処理経路 — PostCSS 一元化と単一バンドル維持

## ステータス

受理済み（2026-11-20 に dev / preview で GUI 描画復活を実測確認。ブレークポイント・カスタム色の細部検証は限定的）

## コンテキスト

Tailwind CSS 4.3.5 への更新で `tailwindcss` main 入口が互換用のスタブとなり、`vite.config.ts` での `import tailwindcss from "tailwindcss"` + `plugins: [react(), tailwindcss()]` がビルドエラー（config 読込失敗）を起こした。CSS 側は v3 構文（`@tailwind base` 等 + `tailwind.config.cjs` の JS テーマ）のままだった。同時に Lightning CSS の strict 解析が `theme.ts` の `vscode-border`（`--` 欠落）を警告として露出し、Vite 7 → 8 の rolldown 移行ではチャンク分割の一般的な手法が、Webview を前提とする本 GUI の構成と衝突した。

## 決定

- Tailwind 処理は `@tailwindcss/postcss` による PostCSS 経路（`postcss.config.cjs`）へ一元化する。`vite.config.ts` のプラグイン指定は廃止（`@tailwindcss/vite` は導入しない）。
- CSS 入口（`src/index.css` / `src/indexConsole.css`）は CSS-first なアプローチへ移行: `@import "tailwindcss/theme.css" layer(theme)` + `@import "tailwindcss/utilities.css" layer(utilities)` + `@config "../tailwind.config.cjs"`。`preflight.css` を import しないことで v3 の `corePlugins.preflight: false`（webview 埋め込み用）を代替する。
- gui は単一バンドル方針を維持する（webview の単一 `<script type="module">` 前提、`assets/[name].js` 固定名）。チャンク分割提案（codeSplitting / dynamic import）は不採用とし、`build.chunkSizeWarningLimit: 2048` で監視閾値のみ設定する。大型依存の dynamic import 化は任意の別テーマ施策とする。
- `@config` 互換層で色・ブレークポイントの写し方に問題が顕在化した場合は、CSS 側 `@theme` への完全移行へ切り替える（次善策）。

## 結果

- プラス: 500 kB 警告が正常（2048 未満なら沈黙）。ビルド設定が webview 実体（単一 script タグ、hash 無し名）と一致。webview CSP / URI マッピングと JetBrains 側コピーの単純さが保たれる。
- マイナス: バンドルの初回 parse コストは単一のまま（webview のローカル読み込みなので実被害は小さい）。JS 設定と CSS の二重構造が続く（移行完了までの技術的負債）。
- 検証: 描画・theme.ts 修正・CSS 経路は実測済。`@config` 経由のブレークポイント（2xs / int 等）のカバレッジは目視確認のみ。
