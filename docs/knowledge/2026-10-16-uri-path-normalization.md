# URI Path Normalization with uri-js

## 概要

Windows環境において、`uri-js` ライブラリを使用してパスをパースする際、バックスラッシュ (`\`) が自動的に URL エンコード (`%5C`) されてしまう問題への対策。

## 問題

`getCleanUriPath` 関数において、`uri-js` がパス内の `\` を `%5C` にエンコードしてしまっているため、その後の `replace(/\\/g, "/")` による正規化が機能しない。これにより、Windows環境でのパス区切り文字の判定が正しく行われず、テストが失敗する。

## 解決策

`getCleanUriPath` の中で、`uri-js` から取得した `path` に対して、正規化を行う前に `decodeURIComponent()` を適用し、エンコードされた文字（`%5C` など）を元の文字（`\`）に戻してから置換処理を行う。

```typescript
let clean = decodeURIComponent(path).replace(/\\/g, "/");
```

## 影響範囲

- Windows環境でのファイルパス処理
- `getUriPathBasename` や `findUriInDirs` を使用するコンポーネント
- チャンキング処理 (`shouldChunk`) の判定精度
