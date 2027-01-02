---
name: vsixのextension.jsをvscodeスタブで直接実行しバンドル環境を再現する
copyright: © 2026 Schwarzemona All rights reserved.
---

# vsixのextension.jsをvscodeスタブで直接実行しバンドル環境を再現する

## 目的

「node テストは緑なのに拡張（バンドル）だけ壊れる」問題（wasm 解決・esbuild 翻訳など）を
拡張ホスト起動なしに再現・切り分ける。

## 手順

1. `tar -xf <vsix> -C probe_tmp --no-same-owner extension/out/extension.js`
   （bsdtar では `-C` が member 指定より**前**）。out/ 一式（wasm 含む）を同じ配置に置くほど忠実。
2. `extension.js` のコピー末尾に追記:
   `try { init_<対象モジュール名>(); } catch(e){...}` （esbuild の `__esm` 遅延 init を手動発火）
   と `module.exports.__probe = { <検証したい関数...> };`
3. probe スクリプトで `Module._load` をインターセプトし `request === "vscode"` を
   Proxy スタブで応答、`require("./extension-probe.js")` を実行して関数を呼ぶ。
4. `__dirname` が実際の配置（out/）と一致するため、wasm パス解決やバンドル翻訳後の
   挙動をそのまま検証できる（例: `PROBE_OK symbols: fooBar:function_declaration, ...`）。

## 補助教訓

- core（拡張ホスト）側の `console.*` は通常ウィンドウでは DevTools（webview）に**出ない**。
  無言失敗の切り分けには gui（webview）側 thunk に一時的な件数ログ
  （例: `fetched N files -> M symbols`）を仕込み、**未発火／空戻し／正常**を判別する。
- 「エラーが出ていない」は未発火・空戻しのどちらも成立するため証拠にならない。
