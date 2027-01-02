---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 087: GUI のコピー・カットはネイティブコピーと Clipboard API を優先する

## 状態

受理済み（2026-12-24）。

## 背景

- GUI でテキストを選択して右クリックコピーや `Ctrl+C` / `Cmd+C` を行うと、意図しない内容がクリップボードへ入ったり、コピーされないことがある。
- `Layout` に、`Ctrl+C` 時に `window.getSelection().toString()` を 100ms 後に `navigator.clipboard.writeText` する補完処理があった。
- この補完処理は、ネイティブコピーの結果を後から上書きし、ブロック要素をまたいだ選択で改行や空白を失わせる恐れがある。
- TipTap 入力欄の `handleVSCMetaKeyIssues` は、選択範囲の有無を確認せず `Mod+C` / `Mod+X` を処理していた。
- 選択なしの `Ctrl+C` でクリップボードを空にしたり、ネイティブコピーを `preventDefault` で止めたりする可能性があった。
- TipTap 入力欄のコピーでは `editor.state.doc.textBetween(...)` のブロック区切りが指定されておらず、複数段落の改行が失われうる。

## 決定

1. `Layout` のグローバルな `Ctrl+C` 補完処理を削除する。
2. 右クリックコピーと `Ctrl+C` は、まずネイティブコピーに委ねる。
3. TipTap 入力欄の `Mod+C` / `Mod+X` は、Editor 側に選択範囲があるときだけ処理する。
4. 選択範囲がない `Mod+C` / `Mod+X` では `preventDefault` / `stopPropagation` しない。
5. TipTap 入力欄のコピー・カットでは `editor.state.doc.textBetween(from, to, "\n")` を使い、段落境界を改行として保持する。
6. コピー・カットでは `navigator.clipboard.writeText` を先に試し、失敗した場合のみ `document.execCommand("copy")` / `document.execCommand("cut")` へ退避する。

## 影響

- プラス: ネイティブコピー後に GUI 側がクリップボードを上書きする問題を避けられる。
- プラス: 選択なしの `Ctrl+C` でクリップボードを壊す可能性を減らせる。
- プラス: TipTap 入力欄での複数段落コピーで、段落境界が保持されやすくなる。
- プラス: `Caps Lock` による大文字 `C` でも、小文字 `c` として処理できる。
- マイナス: VS Code の `.ipynb` 向けに想定されていた「GUI 内コピーでもネイティブコピーを遮断する」挙動は弱まる。ただし notebook 向けワークアラウンドが現在の GUI で必要な場面は限定的である。
- マイナス: 右クリックコピーの不具合が残る場合、原因は GUI 側右クリック処理ではなく、Webview のフォーカス・選択範囲喪失・IDE ネイティブメニュー挙動にある可能性が高い。
- 注意: `useCopy` の失敗握りつぶしは別問題として残っている。
