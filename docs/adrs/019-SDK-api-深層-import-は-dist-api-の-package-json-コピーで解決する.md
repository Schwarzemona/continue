# ADR 019: SDK api 深層 import は dist/api の package.json コピーで解決する

## 状態

受理済み（2026-11-27）。

## 背景

`extensions/cli` は `@continuedev/config-yaml` の深い階層（`dist/schemas/mcp/index.js` 等）の型に依存しており、SDK 経由の参照（`@continuedev/sdk/dist/api/dist/index.js`）を tsconfig の paths で解決する必要があった。esbuild の alias 検証（`scripts/validate-aliases.mjs`）は**パッケージルート指向の alias のみ**を許し、深いサブパスの alias は通らない。また `file:` 依存は junction であるため、`exports` マップの無い深いパスへ TS が解決できない。

## 決定

- SDK のビルド成果物へ `api` サブパッケージの `dist` を `dist/api/dist` としてミラーし、さらに api の `package.json` を `dist/api/` へコピーする（copy は `typescript/scripts/postbuild.mjs`。bash 版 `build.sh` も同様の仕組み）。
  これにより実行時（Node の package.json 駆動解決）と型解決（`types` フィールド経由）の両方が「実体のある dist/api」上で一致する。
- cli の esbuild alias は引き続きパッケージルートのみ（`@continuedev/sdk → sdk/dist`）。深いインポートは dist 上の package.json に任せ、alias 側で深パスを増やさない。
- cli の tsconfig にはリテラルな `node_modules/@continuedev/*` import を拾うため `"node_modules/@continuedev/*": ["./node_modules/@continuedev/*"]` を置く。

## 影響

- プラス: 深いインポートが esbuild / tsc / Node 実行時の三つの解像度で同一に解決され、`validate-aliases` を緩めずに済む。スモーク（`export * from "./api/dist/index.js"`）で検証済み。
- マイナス: SDK dist が api dist の二重コピーで太る。api 変更不要時も再コピーの手順（postbuild）が走らないと dist が古くなる。
- 関連: ADR 020、テーマアーカイブ `2026-11-27-CLIサルベージとSDK移植ビルド.md`。
