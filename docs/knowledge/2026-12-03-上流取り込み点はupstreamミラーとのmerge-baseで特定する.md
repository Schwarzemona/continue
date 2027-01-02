---
name: 上流取り込み点はupstreamミラーとのmerge-baseで特定する
copyright: © 2026 Schwarzemona All rights reserved.
---

# 上流取り込み点はupstreamミラーとのmerge-baseで特定する

## 事実

- 「`upstream` の語を含むマージコミット」を差分基準点にすると**最も古い取り込み点を拾う**。`git log --grep=upstream --merges -1` が返した `c21843805`（2026-04-16）は、実際の最新取り込み点 `5522c6f44`（2026-07-20, `docs: remove Sign in link (#13005)`）より約3か月古かった
- 本リポジトリは上流 continuedev/continue を **`origin` の `main` ブランチへミラー**し、作業ブランチ `Branch_main` がそれをマージしている（`upstream` remote は設定されていない）
- したがって最終取り込み点は `git merge-base HEAD origin/main` で機械的に得られる。これが指すコミットは HEAD の祖先である（`git merge-base --is-ancestor <tip> HEAD` が exit 0）
- 基準点を誤ると症状が出る: 上流側の削除が差分へ混入し `deleted=1347` という異常値（正しくは 1247）、上流由来ファイル55件へ誤ったマーカー付与（608件中）。**削除件数の爆発は基準点誤りのシグナル**

## 手順・パターン

1. 基準点はピン留めせず `git merge-base HEAD <上流ミラーrefs>` で自動解決し、解決失敗時のみピンの fallback を持つ。サマリへ解決根拠（`baseSource=`）を出力して成り行きを追えるようにする
2. 基準点の疑いは `git diff --name-status -M <base> HEAD` の `D` 件数で判定する。フォークが意図的に削除した範囲（本フォークでは上流 `docs/**` 全面、JetBrains 側、上流専用 CI・リポジトリ内設定）を超えるなら基準点が古い
3. 一括付与は必ず `--dry-run` のサマリ（`targets`/`added`/`modified`/`deleted`）を人が確認してから適用し、`--revert` を先に用意する
4. `run_terminal_command` が使用不能なとき、git の状態は `.git/FETCH_HEAD`・`.git/packed-refs` の読み取りで代替できる（remote tip の SHA、branch 追跡設定は `.git/config`）

関連: ADR 035、テーマ `archive/2026-12-03-ライセンス通知.md`
