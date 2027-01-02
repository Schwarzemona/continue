---
copyright: © 2026 Schwarzemona All rights reserved.
---

# ADR 103: CLI の読み書き検索は core 基準へ寄せ、Search の行一致と CLI 固有上限は維持する

## 状態

受理済み（2026-12-29）。ADR 098（coreBridge の足場）の続編。ADR 096（ripgrep 既定）と整合する。

## 背景

CLI の `Read` / `Write` / `List` / `Search` は素の `fs` / `child_process.exec` に依る独自実装のまま残り、core 側で入った改善（パス解決・セキュリティ判定・切り詰め規則）が届いていなかった。差は実バグ級を含んだ:

- `Write` は `throwIfFileIsSecurityConcern` を一度も呼んでおらず、`.env` や `.git` 配下への書き込みが無検査だった
- `Search` は `exec` でシェル文字列を補間して実行しており、インジェクション余地があった。`.gitignore` の手変換は ripgrep の native 処理と重複し、1000字超の行は丸ごと破棄していた
- `Read` のセキュリティ判定は解決前の生のパスに対して行われ、相対・`~`・`file://` の解決が無かった
- `List` は 1 段一覧のみで、再帰・件数上限・パス解決が無かった

一方で全面統一はできない点が 2 つある。core の `grep_search` は `rg -l` による**ファイル一覧**を返し、CLI の `Search` は `rg -n` による**行一致**を返す（意味が違う）。統一すると CLI の検索実用性が落ちる。また `readFilesSet`（編集前に読む必須要件）や `parallelToolCallCount` で按分する chars/lines 上限は CLI 固有の状態で、core 実装に相当が無い。

## 決定

1. **挙動は core 基準へ寄せる**。パス解決は `src/coreBridge/paths.ts` に集約し、セキュリティ判定は**解決後の `displayPath`** を `preprocess` と `run` の両方で `throwIfFileIsSecurityConcern` に通す。`List` は core の `lsToolImpl`（`walkDir`・200 件切り詰め）の出力形式を正とし、size 表示は廃止する（必要なら `Bash`）。
2. **`Search` は ripgrep 必須のツールとして扱う**。grep/findstr フォールバックは登録ゲート `checkIfRipgrepIsInstalled()` と重複しており、シェル経由の実行リスクだけを残していた為、廃止する。実行は `runRipgrep`（`spawn("rg", args)`、パターンは `-e`）。`prepareQueryForRipgrep`・`SEARCH_SCOPE_NOTE`・長行の省略表現は core と共有する。
3. **`Search` の行一致の意味は維持する**。core のファイル一覧へは統一しない。共通化するのは配線（実行方法・gitignore 処理・切り詰め・無一致時の案内）まで。
4. **読み取り上限は core の token 制限（`contextLength/32`）を先に、CLI の chars/lines 上限（並列按分）を後に適用する**。token 制限は `ReadTokenLimitModel = Pick<ILLM, "title" | "contextLength">` で供給し、供給できないときは core 側判定を省略する。`readFilesSet`（realpath キー）は CLI 固有状態として維持する。
5. **model 向けパラメータ名（`dirpath` / `filepath`）は維持**し、core 側命名（`dirPath`）へは呼び出し直前で写す。

## 影響

- プラス: 実バグが潰れた（`Write` の `.env` / `.git` 拒否、シェルインジェクション余地の消去、セキュリティ判定対象のズレ解消）。`Search` の長行は削除でなく省略になり、無一致時は検索範囲の案内が返る。`Read`/`Write`/`List`/`Search` が `~`・`file://`・ワークスペース相対（一意マッチ補完）を受け付ける。
- プラス: core 側の改善が coreBridge 経由で CLI に自動的に伝播する（ADR 098 の利益がこの 4 ツールにも及んだ）。
- マイナス: `List` の「size 付き 1 段一覧」は失われた。ripgrep が無い環境で `Search` は使えない（ただし元々登録されない）。
- マイナス: 検索の意味の二体系が残る（core `grep_search` はファイル一覧、CLI `Search` は行一致）。ツール移植や説明の執筆では両者を区別する必要がある。
- 関連: ナレッジ `2026-12-28-CLIの読み書き検索ツールはcoreBridgeのパス解決とセキュリティ判定を通す.md`、テスト `fsToolParity.test.ts` / `searchCode.test.ts` / `chatModel.test.ts`。
