---
name: CLIのTUI表示修正とserveオプションの整理
copyright: © 2026 Schwarzemona All rights reserved.
---

# CLIのTUI表示修正とserveオプションの整理

## テーマの目的

- `cn`(CLI) の TUI で、セッション一覧などのセレクターがターミナル画面からはみ出て上下の見切れ・スクロールが発生している問題を解決する。
- 使われなくなった、または役割を終えた CLI 機能(`--resume` スラッシュコマンド、モデル能力警告と capability 判定、`cn serve --monitor`)を整理する。

## テーマのコンテキスト

- `extensions/cli` は Ink(React CLI フレームワーク)で TUI を構築している。
- `TUIChat.tsx` のレイアウトは「上部: `StaticChatContent`(Ink の Static で標準出力へ追記、`flexGrow={1}`)」+「下部: `flexShrink={0}` の固定エリア(`ActionStatus` / `ScreenContent` / `BottomStatusBar`)」という構成。
- Ink は静的出力の後の動的領域を端末最下部へ描画するため、動的領域(セレクター)の合計高さが端末行数を超えると上端が画面外へ押し出される。
- `cn serve` は TTY があれば通常の TUI を起動する(`serve.tui.ts`)ため、従来 stdout へ進行を出していた `--monitor` と役割が重複していた。

## テーマの作業計画

- [x] CLI の既定画面高さの決定箇所を特定する
- [x] セレクター表示時の上下見切れを修正する(`SessionSelector` / `SessionPreview` / `Selector`)
- [x] `/resume` スラッシュコマンドを削除する
- [x] モデル能力警告と `isModelCapable()` 判定を削除し、編集ツールを `multiEdit` に統一する
- [x] `cn serve --monitor` をフル削除する
- [x] 各段階で typecheck / lint / テスト / ビルドを実行する

## テーマでの問題

1. セレクターの表示件数が `terminalHeight` のみを基準に計算されており、下部固定エリア(`BottomStatusBar` 等)やプレビューパネルの高さが考慮されていなかった。
2. `SessionPreview` はメッセージ1件を4行と見積もっていたが、改行を含む内容が複数行へ展開され実際は5〜6行になり、row フレックスで最も高い要素がセレクター全体を画面外へ押し上げていた。
3. 高さ予算を減らす修正は `SessionSelector.test.tsx`(標準24行で5件表示を前提)を失敗させた。単体テストはフルスクリーン前提で、実運用の下部 chrome を差し引く設計と両立しない。
4. `--monitor` は `cn serve` が TUI を起動する現在、Ink の出力と `console.log` が混線する可能性もあった。

## 問題に対し試行したこと

- `MAGIC_NUMBER`(過剰分予約)を 9→15 と増やす → 見切れは変わらず、むしろテストが落ちる。
- 固定10件表示に変更 → 件数ではなくプレビューパネルが犯人だったため未解決。
- 両パネルで共通の高さ予算(terminalHeight 基準)を用いる方式へ → 単体テストと衝突。
- 最終方針:
  - `SessionSelector` の高さ計算は元の `terminalHeight - 9` に戻し、下部 chrome 分は **`reservedRows` プロップ**で呼び出し側(`SessionSelectorWithLoading` が 2 を渡す)から注入する。単体テストは 0 のまま。
  - `SessionPreview` は **メッセージを必ず1行(最初の行のみ+切り詰め)に抑え**、表示件数を左リストの実表示件数と同じ値に揃える。これでパネル間の高さズレが発生しない。
  - `Selector.tsx`(ModelSelector / ConfigSelector 共通)にも高さ上限と上下スクロールインジケーターを導入。余計な重複 error ブロックも除去。

## このテーマで分かった情報

- Ink では `Static` で追記した出力はレイアウト計算に関与しないため、動的領域の総高さが端末行数を超えると上端だけが欠ける(下端は維持される)。
- `SessionPreview` のような row 隣接パネルは、独立に高さを計算すると全体の高さを決定してしまう。片方へ件数を渡して揃えるのが確実。
- `useTerminalSize` は `stdout.rows` 未取得時に `DEFAULT_ROWS = 24` を返すため、単体テストでは24行前提の出力になる。
- `isModelCapable()` は警告表示専用に思われていたが、実際には `tools/index.tsx` で `multiEditTool` / `editTool` の選択にも使われていた。正規表現ホワイトリスト方式で provider は未考慮、`deepseek` などが未記載という実態があった。
- `cn serve --monitor` は README / spec / docs のどこにも記載がなく、実装箇所も `index.ts` の option 定義と serve 内部のみ。TTY レス環境でのみ stdout 進行表示の意味が残っていた。

## このテーマで新しく決めたこと

- `/resume` スラッシュコマンドは廃止。セッション再開の一覧表示は `/sessions` に統一(起動時フラグ `--resume` は別機能として維持)。
- モデル能力警告 UI と `isModelCapable()` ユーティリティ(`src/utils/modelCapability.ts`、バレル `src/utils/index.ts`)を廃止。編集ツールは**常に `multiEditTool`** を使用し、`editTool` は既存セッションの表示名変換(`allBuiltIns.ts`)にのみ残す。
- `cn serve --monitor` はフル削除(`src/commands/serve.monitor.ts` とテストも含む)。TTY レス環境の進行確認は `--verbose` とログファイル(`~/.continue/logs/cn.log`)を用いる。
- 本テーマで得た知見はテーマファイルのみへ記録し、ナレッジ・ADR は作成しない(ユーザー判断)。
