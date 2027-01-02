---
name: openai-adaptersはdist消費で編集後buildが必須
copyright: © 2026 Schwarzemona All rights reserved.
---

# openai-adaptersはdist消費で編集後buildが必須

`packages/openai-adapters` は core / gui へ `file:` 依存で提供されるが、消費側が読むのは `package.json` の main/types が指す **dist** である。src を編集しても `npm run build` を忘れると、core は古い型・古い switch 分岐を実行し、tsc と実行時の挙動が食い違う。

## 正しい手順

```powershell
cd packages/openai-adapters
npx vitest run          # watch モード回避のため npx 直呼び（npm test は watch が起動する）
$env:IGNORE_API_KEY_TESTS='true'
npm run build           # dist 再生成
cd ../../core
npm run tsc:check
```

## 兆候

- src の switch から削除したプロバイダ分岐が core の型エラーとして残る、または逆に実行時に古い分岐へ落ちる。
- dist 内の生成 JS（例: `dist/apis/Gemini.js`）に src の変更（`reasoning_content` 等）が反映されているかで再生成を確認できる。

## 関連

- core のテストは `IGNORE_API_KEY_TESTS=true` で API キー試験をスキップできる。
- プロバイダ削減のような横断変更では、openai-adapters → core → gui → extensions/vscode の順で下流の再検証が必要。
