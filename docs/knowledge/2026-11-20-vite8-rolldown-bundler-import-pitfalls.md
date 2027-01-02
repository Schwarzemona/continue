# Vite 8（rolldown-vite）と moduleResolution Bundler の import 落とし穴知識

テーマ「coreとguiのパッケージ更新型エラー修正」第4〜7波で実測した事実の集約。方針の決定は ADR 009。

## moduleResolution "Bundler"

- `exports` map を厳格に尊重する。公開されていない深層パス（例 `@modelcontextprotocol/ext-apps/dist/src/app-bridge`）は解決拒否。
- 旧 "node10" では `exports` 公開のみの依存（`react-router-dom@7`、`@continuedev/config-yaml` 等の `file:` 依存）が解決できず、gui の解決エラーの原因だった。gui / core / gui/tsconfig.node.json は "Bundler" で統一（Vite 実体と一致）。

## rolldown-vite の CJS↔ESM interop

- `exports` map を持たない併存パッケージ（例 redux-persist 6.0.0: `main`=lib/CJS、`module`=es/ESM）で、**CJS サブパスの default import**（lib/ 等）がブラウザ側で namespace ラッパーのまま渡り `getItem`/`setItem` 等の欠落 TypeError になる（esbuild 経路では解消できていた差分）。
- `__esModule: true; exports.default` の CJS を素直にほどかないのが rolldown の実測挙動。
- 回避は同梱の真 ESM サブパス（babel 由来の `es/*`。`export default` の正 ESM）。redux-persist の場合:
  - `import storage from "redux-persist/es/storage"`
  - `import autoMergeLevel2 from "redux-persist/es/stateReconciler/autoMergeLevel2"`
- 型は redux-persist 同梱 `types/index.d.ts` の reference 経由で読み込まれる `declare module "redux-persist/es/..."` / `"redux-persist/lib/..."` の ambient 宣言で解決（ルート import 一度で両名称とも宣言済み）。

## Vite 設定（configLoader: 'native' 移行）

- `__dirname` は非推奨（警告付き、将来 native loader で既定）。`import.meta.dirname` を使う。
- 抑圧環境変数 `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` は暫定手段。`vite.config.ts` の 2 箇所は置換済み（gui）。

## 副次知識

- `[plugin builtin:vite-reporter]` の「Some chunks are larger than 500 kB」は性能提案でありエラーではない。gui の単一バンドル方針では `build.chunkSizeWarningLimit` で監視閾値のみ調整（gui では 2048。方針は ADR 010）。
- 「transforming (N) ...」は進捗表示で無害。
