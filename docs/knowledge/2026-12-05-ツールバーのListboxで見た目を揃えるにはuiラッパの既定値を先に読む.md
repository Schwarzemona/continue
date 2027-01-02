---
name: ツールバーのListboxで見た目を揃えるにはuiラッパの既定値を先に読む
copyright: © 2026 Schwarzemona All rights reserved.
---

# ツールバーのListboxで見た目を揃えるにはuiラッパの既定値を先に読む

## 事実

- `gui/src/components/ui/Listbox.tsx` は headlessui のラッパで、`ListboxButton` / `ListboxOption` が **inline style** で背景・border・角丸・フォントサイズを決めている。既定フォーク値は `defaultBorderRadius = "0.5rem"`、`background = "var(--vscode-input-background)"`、`border = "1px solid var(--vscode-input-border)"`
- inline style は class より優先順位が高いため、`className` に `rounded-full` や `bg-lightgray/20` を書いても**効かない**。見た目を揃えたいならラッパの既定値を変更するか、props（`borderRadius` / `background` / `border` / `fontSizeModifier`）で渡す
- `ListboxButton` の `fontSizeModifier` 既定は `-3`、`ListboxOption` も `-3`（既定フォント14pxなら11px）。`Listbox` 経由でも渡せるが既定では -1 相当の差があり、呼び出し側で明示しないと選択肢とボタンで大きさがズレる
- 文字サイズを既存ツールバーと揃える慣習は `useFontSize(-2)`（`ModelSelect` が label と行に適用）。`ListboxButton` 内の span / `ListboxOption` 内の span に `style={{ fontSize: tinyFont }}` で当てる
- 選択肢の最小幅は `ListboxOptions` の既定 `min-w-[160px]` のままが他一覧と揃う

## 手順・パターン

- 見た目の差を疑ったらソースコードだけでなくビルド成果物を確認する。`gui/dist/assets/index.js.map` と `extensions/vscode/gui/assets/index.js.map` の `sources` / `sourcesContent` を読めば、変更がバンドルへ反映済みかを切り分けられる

```powershell
cd gui; node -e "const m=require('./dist/assets/index.js.map'); console.log(m.sources.filter(s=>/ReasoningEffortSelect|ModelSelect|ui.Listbox/.test(s)).join('\n'))"
```

- 実測したいときは一時的な vitest を `renderWithProviders` で書き、`window.getComputedStyle(el).fontSize` を出力して削除する（jsdom でも cascade は解決される）。文字サイズ単位まで差が出るのは `ModelSelect` の `useFontSize(-2)` とラッパ既定 `-3` の組み合わせを比較したときだけ
- 見た目の比較対象を間違えないこと。`gui/src/components/modelSelection/ModelSelectionListbox.tsx` は config ページの provider ピッカー（`useFontSize` 不使用）で、ツールバーのモデル選択（`gui/src/components/modelSelection/ModelSelect.tsx`）とは別物

関連: ADR 010 `010-gui-tailwind-postcss-single-bundle.md`、ADR 016 `016-root-tailwindcss-for-prettier-plugin.md`
