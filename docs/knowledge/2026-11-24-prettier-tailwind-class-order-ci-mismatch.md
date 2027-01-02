---
name: prettier-plugin-tailwindcss は tailwindcss 解決可否でクラス順が変わる
copyright: © 2026 Schwarzemona All rights reserved.
---

# prettier-plugin-tailwindcss は tailwindcss 解決可否でクラス順が変わる

## 事実

- `prettier-plugin-tailwindcss`（v3 と v4 両対応）は整形時、対象ファイルの近くから **`tailwindcss` パッケージと Tailwind の設定（v4 では CSS の `@theme` 等）を解決**してクラスを正規順に並べ替える。
- **解決できない場合、プラグインはエラーにならずサイレントに内蔵デフォルト（Tailwind v3 風）の並び順へフォールバック**する。したがって「コミット済みのクラス列（v4 順で正規化済み）」と「フォールバック順での期待値」が不一致となり、`prettier --check` が大量の warn を出す。
- v3 順と v4 順の判別例（`DropdownButton.tsx` の実測差分）:
  - v4 正規順: `… gap-1 rounded-md border border-solid bg-transparent px-1.5 py-1 font-medium whitespace-nowrap transition-colors …`
  - v3 風フォールバック順: `… whitespace-nowrap rounded-md border …`
- gui のカスタムテーマ由来クラス（`bg-input`、`text-description`、`ring-ring` 等）は CSS テーマ読み取りに成功した場合のみ正しく扱われる。
- **Prettier 本体のバージョン・lock・コマンド・ignore ファイルが完全一致しても**、`node_modules` に tailwindcss が解決可能な状態かどうかが異なるだけで CI とローカルの合否が反対になり得る。本リポジトリでは CI の `prettier-check` ジョブはルート `npm ci` のみ（gui 等は未インストール）で、gui/node_modules があるローカルと挙動が割れた。

## CI 環境の Windows 再現テクニック（今回の決め手）

```powershell
# コミット済みツリーのクリーンコピーを作る（作業ツリー汚染と無関係）
New-Item -ItemType Directory -Force %TEMP%\ci-repro | Out-Null
cd continue
git archive HEAD --format=tar | tar -x -C %TEMP%\ci-repro
# ルート node_modules だけが見える状態をジャンクションで模擬（管理者不要）
cmd /c "mklink /J %TEMP%\ci-repro\node_modules <リポジトリ>\node_modules"
cd %TEMP%\ci-repro
node <リポジトリ>\node_modules\prettier\bin\prettier.cjs --check "**/*.{js,jsx,ts,tsx,json,css,md}" --ignore-path .gitignore --ignore-path .prettierignore
```

- 後始末は `cmd /c rmdir < Junctionパス >`（リンクのみ削除、実体は無傷）→ `Remove-Item -Recurse` の順。`rd /s` や `Remove-Item -Recurse` をジャンクションに残したまま実行すると実体を辿る危険があるため先に rmdir 必須。
- 差分の絞り込みには「同一ファイルを両環境で整形して `fc.exe /N` で比較」が有効（今回の差分はクラス順のみと即座に確定できた）。

## 切り分けで否定した候補

- Prettier バージョン（lock と npx 解決が 3.10.1 で一致）、`.prettierignore`/`.prettierrc` の未コミット、git 作業ツリーの汚染（clean）、`core.autocrlf`（input、改行差分なし）、複数 `--ignore-path` の扱い（3.10.1 では複数対応済み）——いずれも無関係。

## 関連

- ADR 016（ルート devDependencies に tailwindcss を固定加入した決定）
- テーマ `.continue/themes/archive/2026-11-24-GitHub Actionsのprettier-checkがローカルだけ通る問題.md`
