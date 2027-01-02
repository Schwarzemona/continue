# Windows の npm 操作は --ignore-scripts と明示手順が必須（cli/sdkサルベージ）

2026-11-27 実測（テーマアーカイブ `2026-11-27-CLIサルベージとSDK移植ビルド.md`）。

## 事実

- `prepare`/`prepublishOnly` 系スクリプトに `bash` を使うパッケージ（continue-sdk の `build.sh` 等）は、Windows の npm→cmd 起動で spawn 失敗し、素の `npm install` 全体を道連れにする。
- `file:` 依存は junction で入れられ,**依存先 package.json の dependencies はインストール/hoist されない**（sdk が依存する `openai` が cli の node_modules に出ない）。sdk が `file:../../core` を持つ場合、core 側に `prepare` が無いことは問題にならない。
- `npm --prefix <dir> run <script>` は `<dir>` を cwd にしてスクリプトを実行する（相対参照を使う postbuild 等の設計根拠）。
- lock 再解決（install/uninstall）だけで昇格依存が消えることがある → 実際に import しているパッケージ（`openai` 等）は使う側 devDeps へ直接宣言すべき。
- husky + lint-staged はステージ 465 ファイル規模で prettier への引数が Windows のコマンドライン長上限を超え「The command line is too long」で全滅する（→ ADR 022）。
- cli の vitest 全体実行（`npm test`）は PowerShell 側で OOM クラッシュすることがある。対象を絞った `npx vitest run <files...>` を使う。

## 手順（定石）

1. `npm install --ignore-scripts`（必ず）
2. deps 明示ビルド: openai-adapters → core（`npm run build` = `tsconfig.npm.json`）→ sdk（`build:portable`）→ cli
   （`extensions/cli` の `build:local-deps` に統合済み）
3. 型解析は cli `tsconfig.json` の paths（`core/* → ../../core/dist/*` 等）。core 側 dist が無いと ts2307 多発。
