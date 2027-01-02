# ADR 009: モジュール解決の原則 — moduleResolution "Bundler" と真 ESM サブパス import

## ステータス

受理済み（gui / core の解決は実測で検証済み。アンビエントシムの廃止は mcp-ext-apps.d.ts 削除で実施済み）

## コンテキスト

依存更新（react-router-dom 7、@continuedev/config-yaml、@modelcontextprotocol/ext-apps 2.0.4、redux-persist 6.0.0、Vite 8.3.8）により、解決と相互運用性（interop）の破綻が連鎖した:

1. `node10` 解決では `exports` map しか公開しないパッケージが解決不能（gui の 5 件のエラー）。
2. 旧 `node10` 用に作られたアンビエントな `declare module` シム（mcp-ext-apps.d.ts）が exports 公開サブパスの実解決と衝突。シム内の deep re-export が Bundler 解決で拒否され、エクスポートがゼロの状態（TS2305）となった。
3. rolldown-vite 8 では exports map 無しパッケージ（redux-persist 6.0.0: `main`=lib/CJS、`module`=es/ESM）の CJS サブパス default import が namespace ラッパーのまま渡り、`import storage from "redux-persist/lib/storage"` が `getItem`/`setItem` 欠落のランタイム TypeError を発生（dev / preview で GUI 完全無表示）。
4. Vite の configLoader native 化で `__dirname` が非推奨化。

## 決定

- gui / core / gui/tsconfig.node.json の `moduleResolution` は `"Bundler"` を使う（2026-11-19 ユーザー決定）。`exports` 外の deep import は禁止。
- `exports` でサブパスを公開しているパッケージに対してアンビエントな `declare module` シムを作らない。既存シムは修正（循環になる）ではなく削除する。実パッケージの exports map をそのまま使う。
- CJS/ESM 併存で `exports` map が無いパッケージでは、サブパスの default import に CJS サブパス（`lib/*` 等）を用いない。同梱の真 ESM サブパス（`es/*`。例 `redux-persist/es/storage`）を原則とする。
- Vite config では `__dirname` ではなく `import.meta.dirname` を使う。警告抑制変数 `VITE_CONFIG_NATIVE_IGNORE_WARNING` は暫定手段と位置づけ、原則原因修正とする。

## 結果

- プラス: 解決エラー 5 件・TS2305 2 件・GUI 完全無表示（TypeError）がすべて解消。Vite 実体との解決一致、シムという隠れた間接層の除去、`ext-apps` の型が実 package 定義へ直結。redux-persist は 2026-11-20 に dev / preview で GUI 描画復活を実測確認。
- マイナス: `exports` 無しパッケージはサブパスの ESM 経路選択を各開発者が意識する必要がある（学習コスト）。deep import 禁止は一部ワークアラウンドを禁じる。
- 未解決: core 側 web-tree-sitter と同じく、他の `exports` 無し併存パッケージに同原則を機械適用する監査は未実施（次テーマ候補）。
