---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 093: Codebaseツールはクリック時仮想ファイルとassistant渡しが一致する単一Itemを返す

## 状態

受理済み（2026-12-27）。コミット `03c55f1d0`。

## 背景

Codebaseツール（`codebaseToolImpl`）の検索結果は `uri` を持つ ContextItem の配列だった。GUI は `ToolCallDisplay.tsx` のクリックで `shownContextItems[0]`（1件目の検索結果ファイル）を `openContextItem` で開き、`uri.type === "file"` のため IDE の実ファイル（`showLines`/`openFile`）へ飛ぶ。一方 assistant へ渡る tool result は `messageConversion.ts` が全 `output[].content` を `\n` 結合した相対パスリストであり、クリックで見えるものと一致しない。

`grep_search` / `grep_file` は `uri` を持たない単一 ContextItem を返すため、クリックで `showVirtualFile(name, content)` の仮想ファイルが開き、assistant へ渡る content と自動的に一致する。この非対称が違和感だった。

また retrieval は先頭に `INSTRUCTIONS_BASE_ITEM`（`hidden`、content「以下の質問に関連があるファイルは上記です。」）を付与するが、tool result には「上記」が存在せず、文言が崩れていた。

## 決定

`core/tools/implementations/codebaseTool.ts` は grep 系と同じ形の単一 ContextItem を返す。

1. `uri` を持つ検索結果 Item の `content`（相対パス）を改行結合した単一 Item を返す。`name` は `検索結果`、`description` は `コードベース検索の結果`（grep 系と同体裁）。
2. Item に `uri` を持たせない。GUI はクリックで `showVirtualFile("検索結果", content)` の仮想ファイルを開き、assistant へ渡る tool result と同一のテキストになる。
3. 「結果なし」「エラー」も従来から `uri` を持たず、同じ仮想ファイル経路で同じ文言が開く。結果なし判定は `uri.type === "file"` の Item 数で行う（agent モードでは 0 件でも hidden の指示 Item が 1 件返るため、`results.length === 0` では判定できない）。
4. `INSTRUCTIONS_BASE_ITEM` の指示文は Codebaseツールの出力から除去する。`@codebase` / `@folder` プロバイダの retrieval 呼び出し側は変更しない。

## 影響

- プラス: Codebase 結果クリックで assistant が見たのと同一のファイル一覧（相対パスリスト）が仮想ファイルとして開く。grep 系とクリック挙動が揃う。
- プラス: 意味の崩れた「上記です」指示文が tool result から消え、トークンも節約される。
- マイナス: 検索結果のファイル Item が `output` から消えるため、`getContextItemsFromHistory`（`toolCallStates[].output` 由来のファイル名リンクプール）と `updateFileSymbolsFromToolOutputs`（tree-sitter シンボル取得）の対象から Codebase 検索結果ファイルが外れる。回答中のファイル名リンクは `read_file` 等で後に触れたファイルに限り有効。
- マイナス: 仮想ファイルは読み取り専用テキストであり、クリックから実ファイルへ直結しない。実ファイルへ飛びたければリストのパスから別途開く必要がある。
- 据え置き: リストの並びは `retrieval.ts` の `filepath` ソート順で、関連度順ではない。
