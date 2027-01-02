---
name: GUIでhistory全体購読はトークン毎の全メッセージ再パースを招く
copyright: © 2026 Schwarzemona All rights reserved.
---

# GUIでhistory全体購読はトークン毎の全メッセージ再パースを招く

## 事実

- ストリーミング中はトークン毎に `sessionSlice.streamUpdate` が発火し、Immerにより `state.session.history` の**配列参照だけ**が入れ替わる(古いアイテムのオブジェクト参照は構造共有で安定)。
- したがって `useAppSelector((state) => state.session.history)` を持つコンポーネントは例外なくトークン毎に再描画される。使用しているのが `history.length` だけなら `history.length` を購読すべき。

## 影響(2026-12-07時点の実測分析)

- `StyledMarkdownPreview` が history を購読していたため、react-markdown(非Memo)が全メッセージ分のMarkdown再パース+rehype-highlight再実行をトークン毎に行い、会話が長いほどGUIが重くなった。
- `StepContainerPreToolbar`(history)と `ConversationSummary`(インスタンス毎の `findLastIndex`)も同様のO(n)/トークンコストを持っていた。

## 対策の実装(a052261dc)

- `StyledMarkdownPreview` 内で `<Markdown>` サブツリーを `MarkdownBody` として memo 化(source/components不変なら再パースしない)。
- `StepContainer`/`ToolCallDiv` を memo 化(古いitemのprops参照が安定なので最終アイテムのみ再描画になる)。
- `ConversationSummary` の `isLatestSummary` は呼出側が算出した `latestSummaryIndex` prop で判定する。

## 補足

- `ContinueInputBox`/`TipTapEditor` は既にmemo化済みでコスト源ではない。
- チャットリストの仮想化(windowing)はこのフォークには無い。さらに効かせるなら `content-visibility: auto` か仮想化が次の一手だが、`useAutoScroll` の ResizeObserver と Ctrl-F(FindWidget)との競合検証が必要。
