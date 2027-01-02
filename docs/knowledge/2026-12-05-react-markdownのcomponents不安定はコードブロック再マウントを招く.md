---
name: react-markdownのcomponents不安定はコードブロック再マウントを招く
copyright: © 2026 Schwarzemona All rights reserved.
---

# react-markdownのcomponents不安定はコードブロック再マウントを招く

## 事実

- react-markdown の `components` プロパティは毎回 **同一性の安定したオブジェクト／コンポーネント関数** を渡さないと、カスタム描画コンポーネント（`pre`, `code` など）が「別種」と扱われ、そのサブツリーが完全に再マウントされる
- `gui/src/components/StyledMarkdownPreview/index.tsx` で `components` が無条件オブジェクトリテラルだった時代、ストリーミングで `source` が変わるたびに再マウントが起き、次の症状の原因になっていた:
  - pre 内のスクロール位置喪失（ストリーミング中にコードブロックをスクロールできない）
  - ちらつき・高さのガタつき
  - `StepContainerPreToolbar` の再マウントによる `fileExists` 再取得と、ボタン（null↔作成↔適用）の永久切り替わり
- 安定化形:

```tsx
// index.tsx
const propsRef = useUpdatingRef(props); // 毎レンダー最新 props を ref で参照
const components = useMemo(
  () => ({
    pre: (p) => <Pre {...p} extra={propsRef.current.extra} /> /* ... */,
  }),
  [], // 依存なし = 同一性永久安定
);
```

## 手順・パターン

- メモ化コンポーネント内で変化する値が必要なら、依存配列に入れるのではなく **props を ref 経由**（`useUpdatingRef`）で読む。依存配列への追加は同一性変化＝再マウントに戻る
- 再取得コストのある IDE 要求（例 `fileExists`）は `gui/src/hooks/useIdeMessengerRequest.ts` のモジュールレベル結果キャッシュ（キー `${messageType}:${JSON.stringify(data ?? null)}`）で再マウント時に即時復元できる。ファイル作成後の反映は `refresh()`
- ローディングガードは「結果未確定時のみ隠す」形に緩める: `if (isLoading && result === null)`。常に `isLoading` で隠すと再取得のたびにちらつく

関連: ADR 013 `013-migrate-styledmarkdownpreview-to-react-markdown.md`、テーマ `archive/2026-12-05-GUI違和感解消.md`（#2/#3/#4）
