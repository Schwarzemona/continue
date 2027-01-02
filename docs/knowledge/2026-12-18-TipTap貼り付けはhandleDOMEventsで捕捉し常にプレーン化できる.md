---
name: TipTap貼り付けはhandleDOMEventsで捕捉し常にプレーン化できる
copyright: © 2026 Schwarzemona All rights reserved.
---

# TipTap貼り付けはhandleDOMEventsで捕捉し常にプレーン化できる

## 事実

- gui の TipTap エディタ(mainInput)の貼り付けは2系統に分かれる。
  - Electron(VS Code): `handleVSCMetaKeyIssues`(React の keydown 遮断)が `Mod+V` を捕捉し `document.execCommand("paste")` を実行。Electron ではこれが発火する paste DOMイベントに clipboardData が付く。
  - Web環境: `navigator.clipboard.readText()` + 挿入。`execCommand("paste")` はブラウザでは効かないためこの分岐が必要。
- ProseMirror プラグインの `props.handleDOMEvents.paste` は、経路(execCommand 由来・ネイティブキー・IDE のネイティブ貼り付けメニュー)を問わず paste DOMイベントで必ず呼ばれる。`text/plain` を無条件で挿入し `true` を返せば、HTML パースを経由しない常時プレーン貼り付けにできる。
- プレーン挿入は `Slice.maxOpen(Fragment.from(段落群))` + `tr.replaceSelection(slice)` が良い。ProseMirror 自身の貼り付けと同じく開いた端を持つため、文中貼り付けで前後の段落と正しくマージされ、改行は別段落になる。`split(/\r?\n/)` で CRLF も扱う。
- 画像貼り付けとの住み分けは `text/plain` の有無で判定する。画像オンリーのクリップボードは `text/plain` を持たないので `false` を返して Image 拡張の paste プラグイン(handleDOMEvents.paste、プラグイン登録順で先に走る)に委譲できる。
- HTML 付きテキストを HTML パースで貼り付けると、最小スキーマ(Document/Paragraph/Text/Image)でも `<img>` が Image ノード化しうる。プレーン化はこれを防止する。

## 注意点

- lib.dom の `ClipboardEvent` 型に `shiftKey` 等の修飾キーは定義されていない(実行時には設定される)。型が必要ならローカル型へのキャストが要る。
- TipTap の `Editor.isEditable` はメソッドではなく getter プロパティ。`editor.isEditable()` は型エラー。
- jsdom には本物の ClipboardEvent がない。テストは `Event("paste")` に `Object.defineProperty` で `clipboardData`/`shiftKey` を付与し、`view.someProp("handleDOMEvents", (h) => h.paste?.(view, event))` でハンドラを直接呼んで検証する。
- webview での貼り付け系 UI 追加は信頼できない。ネイティブ右クリックメニューには項目を追加できず、独自メニューは `execCommand` 経路依存で実機 VS Code のパッケージ環境で動作しない事例がある。`Ctrl+Shift+V` は VS Code 側に奪われ webview に到達しない。ショートカットやメニューの追加より、既存 paste イベントの捕捉で制御する方式が安全。
