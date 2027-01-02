---
name: web-tree-sitter 0.25+ は dylink.0 付き言語 wasm を要求する
copyright: © 2026 Schwarzemona All rights reserved.
---

# web-tree-sitter 0.25+ は dylink.0 付き言語 wasm を要求する

## 事実

- web-tree-sitter 0.25 以降、`Language.load()` は wasm カスタムセクション名が **`"dylink.0"`** のものしか受け付けない（`web-tree-sitter.js` の `getDylinkMetadata` 内 `failIf(name !== "dylink.0")`）。失敗時の Error はメッセージが**空**で、`getDylinkMetadata`/`failIf` スタック trace と `core` 側の `console.debug("Unable to load language for file", ...)` が唯一の手がかり。
- 0.24.x まで（および 0.21.0）は旧 emscripten の `"dylink"` セクションでも動作した。
- `tree-sitter-wasms`（npm、最終版 0.1.13）の wasm は旧 `"dylink"` のみで、**恒久レガシー**。旧セクションか新セクションかは次の方法で判別できる:

```js
const m = new WebAssembly.Module(fs.readFileSync(wasmPath));
console.log(WebAssembly.Module.customSections(m, "dylink.0").length); // 0 なら 0.25+ 非互換
```

- `Language.load(path)` でも `Language.load(Uint8Array)` でも結果は同じ（パブリック API では迂回不可）。

## 代替 wasm パッケージの実測比較（2026-11-23、必要 27 言語）

- `@vscode/tree-sitter-wasms`: npm レジストリに**存在しない**（404）。
- `@repomix/tree-sitter-wasms@0.1.17`: 17 言語のみ。
- `@cursorless/tree-sitter-wasms@0.14.0`: 44 wasm だが elisp/embedded_template/ocaml/ql/rescript/systemrdl/toml/solidity 不在。
- `@2h2d/tree-sitter-wasms@0.2.1`: 16 言語のみ。
- `@s-h-a-d-o-w/tree-sitter-wasms@1.0.5`: 全 27 言語を web-tree-sitter 0.27.2 でロード・parse 成功（tree-sitter-cli 0.27 / web-tree-sitter 0.27 ベースのビルド、Unlicense、`out/tree-sitter-<lang>.wasm` 構成は旧 package と互換）。

## 付随して分かった Windows 特有のテスト失敗（CI の Linux では起きない）

- `walkDir.test.ts`「should skip symlinks」: `fs.symlinkSync` が `EPERM`（Windows はシンボリックリンク作成に管理者権限または dev mode が必要）。
- `RootPathContextService.vitest.ts` 全 43 件: `path.join(URI, ...)` が生成する `file:` セグメントを NTFS が拒否（`ENOPROTOOPT, ... syntax is incorrect`）。Linux は `:` をパスに許すため相対ディレクトリ `core/file:/tmp/...` が作られて緑になる（upstream main と同一コードの既存問題）。
- `resolveWorkingDirectory.vitest.ts`(3 件) / `runTerminalCommand.vitest.ts`(1 件): 「on Unix」前提のテストが Windows で失敗。

## 関連

- ADR 015（供給元切替の決定）
- テーマ `.continue/themes/archive/2026-11-24-CIテスト修正-tree-sitter-wasmsABIとazure構築apikey.md`
