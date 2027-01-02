---
name: ADR 064 - GUI では barrel を使わず直接 import する
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 064 - GUI では barrel を使わず直接 import する

## 状態

受理済み（2026-12-14）

## 背景

GUI には `eslint-plugin-no-barrel-files` が導入されていたが、`no-barrel-files/no-barrel-files` ルールは `warn` のままであった。
GUI 内には、中身のない `index.ts` (barrel ファイル) や `@headlessui/react` の再エクスポート専用ファイルが存在し、インポート元から実体への追跡が困難な状態であった。
また、barrel 経由のインポートは、バンドル負荷の増大や循環依存の調査を困難にする。

## 決定

- GUI では、中身のない `index.ts` (barrel ファイル) を削除する。
- `@headlessui/react` の再エクスポート専用ファイルは削除する。
- GUI の UI primitive は直接インポートすることを基本とする。
- `components/ui/index.ts` は廃止する。
- `no-barrel-files/no-barrel-files` ルールは GUI において `error` として運用する。
- `core` および `extensions/vscode` の barrel 整理は本決定の対象外とする。

## 影響

### プラス

- GUI のインポート先が実体に近くなり、依存関係の追跡が容易になる。
- barrel 経由で不要なモジュールが読み込まれる可能性を低減できる。
- GUI における barrel ファイルの追加を lint で防止できる。
- `components/ui` の再エクスポートによる間接参照を減らせる。

### マイナス

- インポート文が増加する。
- 共通 UI 集約を前提にしたテスト mock は見直しが必要になる。
- `core` には同様の方針を即座に適用できない。
- `core` の一部の `index.ts` は barrel ではなく、レジストリや実装本体であるため、一律の削除はできない。
