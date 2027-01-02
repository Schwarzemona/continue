# ADR 016: CI の Prettier 整合のためルート devDependencies に tailwindcss を追加

## 状態

受理済み（2026-11-24）

## 背景

`.prettierrc` に `prettier-plugin-tailwindcss` を明示しており（cda5727e7、e4b7cbf33）、className 内の Tailwind クラス並べ替えが整形対象になっている。ところが CI の `prettier-check` ジョブはルート `npm ci` のみで gui 等をインストールしないため、プラグインが `tailwindcss` を解決できず内蔵デフォルト（v3 風）の並び順にフォールバックする。ローカルは gui/node_modules の `tailwindcss@4.3.5` で v4 正規順に整形済みであり、同一コミットなのに CI だけ gui 配下の大量 `.tsx` が warn になって失敗した（Prettier 3.10.1・lock・コマンドは完全一致。原因はプラグインの tailwindcss 解決可否のみと再現環境で確定）。

## 決定

- ルート `package.json` の devDependencies に **`tailwindcss: ^4.3.5`** を追加する（コミット `3df95beea`、package.json/lock の 2 ファイル +9 行）。gui の指定・解決版（4.3.5）と意図的に同一に揃え、プラグインのクラス正規順をローカルと CI で一致させる。
- 代替案は不採用:
  - 案A（prettier-check ジョブで setup-packages により gui 依存もインストール）: CI 時間が大幅に重くなる。
  - 案C（`.prettierrc` からプラグインを外しクラス並べ替えを整形対象から除外）: クラス正規化の恩恵を捨てることになり望ましくない。

## 影響

- プラス: CI 追加コストはルート npm ci の 1 パッケージ分のみ。`git archive` ＋ルート node_modules のみの再現環境で `prettier --check` が pass し、ローカルも pass を維持（検証済み）。
- マイナス: ** gui の tailwindcss をアップデートする際はルート devDeps の指定も同期が必要**。ずれる（またはルート lock が古いまま放置される）と同じクラス順の不一致が再発する。プラグインが gui の CSS テーマ（`bg-input` 等のカスタム色系）を解決できることに依存する設計で、tailwind 解決が壊れるとサイレントに v3 風フォールバックへ戻る点も脆弱な点として残る。
- 関連: ナレッジ `.continue/knowledge/2026-11-24-prettier-tailwind-class-order-ci-mismatch.md`（フォールバック機構と Windows 再現テクニック）、ADR 010（gui の Tailwind v4 ビルド構成）。
