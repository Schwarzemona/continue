# Tailwind CSS 4 移行の知識（gui 実測より）

テーマ「coreとguiのパッケージ更新型エラー修正」第5・6波で実測した事実の集約。方針の決定は ADR 010。

## パッケージ構造（tailwindcss 4.3.5）

- main エントリ（`dist/lib.mjs` / `dist/lib.js`）の既定 export は `postcssPluginWarning`（警告を投げる互換スタブ）。`tailwindcss` を Vite/PostCSS プラグインとして直接使うとエラー（v3 流の `plugins: [tailwindcss()]` は不可）。
- プラグインは `@tailwindcss/postcss`（PostCSS 経路）へ分離。Vite ネイティブ経路は `@tailwindcss/vite`（本リポジトリでは未導入）。
- CSS 部分 export を公開: `./index.css` / `./theme.css` / `./preflight.css` / `./utilities.css`（`@import "tailwindcss/theme.css" layer(theme)` 等の部分 import に使用可）。
- レガシー JS 設定（tailwind.config.cjs）は CSS ディレクティブ `@config` で読み込み継続可（JsPluginCompat）。

## gui の移行構成

- `postcss.config.cjs` は `@tailwindcss/postcss` + autoprefixer（Vite 自動読込）。vite.config のプラグイン指定は廃止。
- `src/index.css` / `src/indexConsole.css`:
  ```css
  @layer theme, base, components, utilities;
  @import "tailwindcss/theme.css" layer(theme);
  @import "tailwindcss/utilities.css" layer(utilities);
  @config "../tailwind.config.cjs";
  ```
- v3 の `corePlugins.preflight: false`（VS Code webview 埋め込み用）は **preflight.css を import しない**ことで代替。
- `@tailwind base/components/utilities` 直指定は CSS-first の import へ移行。

## Lightning CSS の厳格さ（第6波）

- 生成 CSS の最適化は Lightning CSS が担当（production ビルド）。`var(vscode-border, #555)` のような `--` 欠落変数は「Unexpected token Ident」警告（機能は暗黙に劣化）。
- 原因は `src/styles/theme.ts` の `THEME_COLORS["input-border"].vars[2] = "vscode-border"`。`varWithFallback` は vars 配列を素朴に `var()` 連結するため綴り誤りを検出しない。→ `--vscode-border` へ修正（挙動不変）。
- 警告は entry 数（index / indexConsole）だけ重複出力される。

## 検証状態

- dev / preview で GUI 描画復活を確認済み（2026-11-20）。`@config` 互換層経由のブレークポイント・カスタム色の細部検証は限定的（異常発生時は CSS 側 `@theme` への完全移行が次善策）。
- 補記: ルート package.json の tailwindcss は 3.4.17 のまま（gui の v4 ビルドと無関係）。extensions/vscode は 4.3.5 だが src 内 import なし。
