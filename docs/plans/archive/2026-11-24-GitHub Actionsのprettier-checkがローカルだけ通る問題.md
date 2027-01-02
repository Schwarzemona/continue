---
name: GitHub Actionsのprettier-checkがローカルだけ通る問題
copyright: © 2026 Schwarzemona All rights reserved.
---

# GitHub Actionsのprettier-checkがローカルだけ通る問題

## テーマの目的

CI（prettier-checkジョブ）のみで `npx prettier --check` にwarnが出て失敗し、ローカルではwarnが出ない原因の特定と修正。

## テーマのコンテキスト

- CIコマンド: `npx prettier --check "**/*.{js,jsx,ts,tsx,json,css,md}" --ignore-path .gitignore --ignore-path .prettierignore`
- CIのprettier-checkジョブ（pr-checks.yaml）はルートの `npm ci` のみ。`setup-packages` 等は使わない。
- `.prettierrc` に `"plugins": ["prettier-plugin-tailwindcss"]`（このフォークで追加: cda5727e7, e4b7cbf33）。

## テーマの作業計画

1. Prettierバージョン・lock・ignoreファイル・作業ツリーの一致を確認（すべて一致）。
2. `git archive HEAD` + ルートnode_modulesへのジャンクションでCI環境を模した再現環境を作る。
3. 再現環境でwarn再現 → 差分をファイル1個で比較し原因特定。
4. 対策案A（CIでgui依存インストール）/ B（ルートにtailwindcss追加）/ C（プラグイン削除）からBを採用・検証。

## テーマでの問題

- 同一コミット・同一Prettier(3.10.1)なのに、`continue/` ではpass、CI相当環境では大量warn。

## 問題に対し試行したこと

- `npx prettier --version` とlock/インストール済みバージョン照合 → 3.10.1一致。無関係。
- `.gitignore`/`.prettierignore`/`.prettierrc`/`.gitattributes` のコミット状態、git status(clean)、core.autocrlf(input)確認 → 無関係。
- `git archive HEAD` + `mklink /J`（ジャンクション）でCI相当のクリーンチェックアウトを再現 → warn再現成功。
- `DropdownButton.tsx` の整形出力差分 → **Tailwindクラス並べ替え順序のみ**が差分と判明。
- ルートnode_modulesに `tailwindcss` 無し / `gui/node_modules/tailwindcss@4.3.5` 有り を確認。

## このテーマで分かった情報

- `prettier-plugin-tailwindcss` は整形時にファイル付近から `tailwindcss` パッケージとテーマ解決を試みる。解決できない場合、同梱のデフォルト（v3風）並び順にフォールバックする。
- ローカルは gui/node_modules の tailwindcss@4.3.5 で v4正規順（例: `rounded-md border … whitespace-nowrap`）に並べ替え済み。CIはフォールバック順（例: `whitespace-nowrap rounded-md border …`）で不一致 → warn。
- guiのTailwindは v4.3.5（CSS-firstのテーマ、`bg-input` 等のカスタム色系を含む）で、プラグインは gui 内のCSSテーマも読み取っている。
- windowsでのジャンクション作成は `cmd /c mklink /J` で管理者不要。削除は `cmd /c rmdir <junction>`（ジャンクションを辿らず安全）。

## 問題に対し試行したこと（対策Bの実装と結末）

- ルート `npm install --save-dev "tailwindcss@^4.3.5"`（guiと同じ指定。lockは4.3.5に固定）。
- CI相当再現環境（HEADクリーン+ルートnode_modulesのみ）で `prettier --check` が "All matched files use Prettier code style!" になることを確認。ローカル `continue/` でも引き続きpass。
- 採用検討時: 案A（CIでgui依存をインストール）はCI時間が重いため不採用。案C（プラグイン削除）はクラス並べ替えの恩恵を捨てるため不採用。案Bを採用。
- 結末: 2026-11-24 コミット `3df95beea` `build(deps): add tailwindcss to root devDependencies for CI prettier`（package.json/lock の2ファイル+9行）で完了。

## このテーマで新しく決めたこと

- CIとローカルのTailwindクラス並び順を一致させる方針として「ルートdevDependenciesにtailwindcssを入れ、プラグインのバージョン解決をCIでも可能にする（案B）」を採用。
- 注意: guiのtailwindcssを将来アップデート時はルートdevDepsの指定も同期が必要（ずれると再度同じ失敗が再発する）。
