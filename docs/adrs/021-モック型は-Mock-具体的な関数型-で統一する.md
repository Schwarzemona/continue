# ADR 021: モック型は Mock<具体的な関数型> で統一する

## 状態

受理済み（2026-11-27）。

## 背景

vitest 5 では `ReturnType<typeof vi.fn>` も `vi.fn<any>()` も関数型と互換でなく、`extensions/cli` のテスト約 30 件が TS2322/TS2345 で壊れた。さらに `declaration: true` のパッケージでは実装なし `vi.fn()` のエクスポートがチャンク内部名依存の推論型になり TS2883 を誘発する（ナレッジ `2026-11-27-vitest5ではvi.fnの型注釈を明示する.md`）。

## 決定

- 宣言側は必ず型を持つ: `type Mock` を import し、`const onX: Mock<(a: T) => void> = vi.fn()` の形へ統一する。Props 由来のシグネチャは `Mock<React.ComponentProps<typeof C>["onX"]>` で取る。
- `__mocks__` 等のモジュールエクスポートにするモックはジェネリクス必須: `vi.fn<(...args: any[]) => any>()`。連鎖する場合は意味のある戻り値型（例 `vi.fn<() => Promise<string>>()`）を書く。
- オーバーロードを持つ外部関数（uuid の `uuidv4` 等）のモックは `vi.mocked<() => string>(fn)` のように明示引数型で固定する。

## 影響

- プラス: チャンク名や vitest 側の型変更に強く、`declaration` ビルドでも安全。Mock の呼び出し側は正しい引数型で検査される。
- マイナス: ジェネリクス記述の手間。upstream（Continue 本体）と同型のテストコードを持つ場合、取り込みに際してリネーム作業が発生する。
- 関連: テーマアーカイブ `2026-11-27-CLIサルベージとSDK移植ビルド.md`。
