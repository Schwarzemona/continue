# VS Codeのtab.inputは型上は必須だが実行時にundefinedのタブ型がある

## 事実

`vscode.Tab.input` は `@types/vscode`（本拡張は 1.70 でコンパイル）では `readonly input: TabInput` と**オプションなし**で宣言されているが、union は `TabInputText | TabInputTextDiff | TabInputCustom | TabInputWebview | TabInputNotebook | TabInputNotebookDiff | TabInputTerminal | unknown` のみ。これらに該当しないタブ（補助バーのタブ表示有効化時の webview view タブ、ウォークスルー等の特殊タブ）では**実行時に `input === undefined`** となり、`tab.input.uri` 等は TypeError になる。

`vscode.window.tabGroups.all` はエディタ領域の全タブグループを走査対象とするため、1つでもそのようなタブがあると無ガードの走査は必ず落ちる。

## 本リポジトリでの教訓

- `getViewColumnOfFile`（`extensions/vscode/src/util/vscode.ts`）が `tab.input` をガードなく参照しており、**そのタブが存在する間、openFile を経由する全編集が失敗（旧実装ではハング）**していた。2026-12-23 に `input?.uri` ガードで修正。
- 上流 Continue 自身は `getFullScreenTab`（`commands.ts`）で `(tab.input as any)?.viewType` と optional chaining を使っており、この実行時の癖を認識している。**同じ tabGroups 走査でも防御の有無が混在**していた点に注意。
- 上書き禁止の教訓: tabGroups を走査するコードは `input` も `input.uri` も常にオプショナルとして扱うこと。

## 症状の見え方

この TypeError は呼び出し経路によって見え方が変わる。例外が伝播すれば即時エラー、try/catch で握りつぶされるかつ Promise が解決されないと**無限ハング**になる（2026-12-23 の openEditorAndRevealRange 修正前は後者だった）。
