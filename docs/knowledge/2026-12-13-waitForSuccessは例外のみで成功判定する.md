---
name: waitForSuccessは例外のみで成功判定する
copyright: © 2026 Schwarzemona All rights reserved.
---

# waitForSuccessは例外のみで成功判定する

## 事実

- `extensions/vscode/e2e/TestUtils.ts` の `waitForSuccess` は、渡された関数が例外を投げなければ成功とみなす。
- 戻り値が `false` でも成功として扱い、条件が満たされるまで繰り返さない。
- 条件待ちにしたい場合は、条件を満たさないときに `throw` するか、`expect(...)` で例外を発生させる必要がある。

## 誤用しやすい例

```ts
await TestUtils.waitForSuccess(async () => {
  return (await editor.getText()).includes(llmResponse);
});
```

これは初回の戻り値が `false` でも成功するため、実質的に待機しない。

## 正しい例

```ts
await TestUtils.waitForSuccess(async () => {
  expect(await editor.getText()).to.include(llmResponse);
}, DEFAULT_TIMEOUT.MD);
```

## 運用メモ

- `waitForSuccess` は DOM 要素の取得や状態確認のリトライに便利だが、条件待ちヘルパーではない。
- 条件待ちに使う場合は、失敗時に必ず例外を投げさせる。
- `before each` のような複数ステップの集合では、各ステップに個別タイムアウトを置き、全体タイムアウトは `XXL` など大きめに確保すると失敗原因を切り分けやすい。
