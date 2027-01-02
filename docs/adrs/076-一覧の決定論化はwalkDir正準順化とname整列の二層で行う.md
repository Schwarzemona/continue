---
name: ADR-076 一覧の決定論化はwalkDir正準順化とname整列の二層で行う
copyright: © 2026 Schwarzemona All rights reserved.
---

# 076 - 一覧の決定論化はwalkDir正準順化とname整列の二層で行う

## 状態

受理済み(2026-12-22)

## 背景

`read_skill` / `request_rule` のツール説明欄に列挙されるスキル・ルール一覧の並びが、
ファイルシステムの列挙順をそのまま継承していた。`listDir` は FS 順を素通しし、
`walkDir` は DFS の `stack.pop()`（LIFO）でサブディレクトリを**逆順**に処理するため、
実測で一覧は逆アルファベット順になった。NTFS は名前の整列順を返すため Windows では偶然整列順だったが、
ext4 等はハッシュ順で環境依存・作成削除でも変動する。

Anthropic 経路は `cache_control` を `system` テキストにのみ付与し、キャッシュは `tools → system → messages`
の接頭辞で効くため、**tools 説明欄が 1 バイト変わると system のキャッシュも失効する**。
同様に `ls` ツール、repo map、`@file` サブメニュー、MCP tool の登録順、slash command の並びも
走査順で内容が変わり、うち MCP tool は同じくキャッシュ接頭辞を成す。
加えて `core.ts` は初回 config load 後に `CodebaseRulesCache.refresh()` を非同期で走らせ、
完了後 `reloadConfig` を実行するため、**起動直後の 1 リクエストだけ tools が変わった**。

## 決定

1. **走査順の正規化は `core/indexing/walkDir.ts` で行う**（IDE 側の `listDir` 実装ではない）。
   各ディレクトリの `entries` を昇順ソートし（キャッシュ配列を書き換えないよう copy してから sort）、
   子ディレクトリは `childContexts` に集めてから**降順で `stack.push`** する。
   出力は「現ディレクトリの entries を昇順 yield → 各サブディレクトリを昇順深掘り」の正準 pre-order とする。
   実装箇所を core に置いたのは、JetBrains 等の他 IDE・`FileSystemIde`（CLI/test）・`reverseMessageIde`
   経由まで 1 箇所でカバーできるため。
2. **一覧生成箇所でも name 整列する（二重の保証）**。`requestRule.ts` の `getAvailableRules`、
   `readSkill.ts`（definition）および `readSkill.ts`（implementation の `SkillNotFound` 一覧）で
   `canonicalizeSkills` / name 昇順ソートを適用する。
3. **名前比較は `core/util/nameOrder.ts` の `compareNormalizedNames` に一本化する**。
   一次キーは `toLowerCase()`、二次キーは生 name の codepoint 比較。`localeCompare` は
   locale 依存で環境間非決定になるため使用しない。
4. **同名の解決規則は「登録経路順の先頭 1 件」で統一し、表示順だけを name 昇順に固定する**。
   skills は `.continue/skills` → グローバル `.continue/skills` → `.claude/skills` の順、
   rules は `loadRules` の `unshift` 順（既存の優先度設計を変える）。
   skills 側には `canonicalizeSkills` で name 単位 dedup を追加する（rules 側の
   `uniqueRulesBySourceFile` + `getAvailableRules` と同じ二層方針）。
   これは `readSkillImpl` / `requestRuleImpl` が name の先頭 1 件を返す挙動と一覧を一致させるため。
5. **`FileContextProvider.loadSubmenuItems` の切り捨ては `slice(0, MAX_SUBMENU_ITEMS)`（先頭 N 件）**へ変更する。
6. **colocated rules は `loadRules` 側で進行中の refresh を待機する**（`CodebaseRulesCache.waitForPendingRefresh()`）。
   refresh 自体は非同期のまま維持し、起動時の `refresh()` 開始を `ConfigHandler` 生成直後
   （最初の config load より前）へ移動する。post-refresh の `reloadConfig` は残す
   （tools が同一ならキャッシュは失効しない）。

## 影響

- プラス:
  - tools 説明欄（＝プロンプトキャッシュの接頭辞）が FS 列挙順・OS・ファイル増減から切り離され、
    skills/rules の一覧が name 整列で固定される。一覧の件数も同名重複で揺れなくなる。
  - 起動直後の 1 回だけの tools 変化が消え、1 リクエスト分のキャッシュ失効が無くなる。
  - `ls`・repo map・`@file` サブメニュー・MCP tool 登録順・slash command・FileTree の並びが決定論になる。
  - index の正しさは `refreshIndex` の Map/Set 差分で順序非依存のため、**再 index は不要**。
    起動時の walk を `walkDirCache`（30 秒 TTL）が index 側で再利用するため、体感コストはむしろ下がりうる。
  - 既存テスト（`walkDir.vitest.ts` は `sort()` 後に比較）は壊れず、順序を保証するテストを新規追加できた。
- マイナス:
  - **初回 config load がワークスペース全体の walk 完了まで待機する**。巨大リポジトリでは初回設定の反映が遅れる。
    上限時間付き待機（`Promise.race`）で回避可能だが、その場合は決定論性が一部戻る。
  - `@file` サブメニューの内容が「辞書順の先頭 N 件」に変わる。1 万件を超える大規模ワークスペースでは
    辞書順で末尾側のファイルがサブメニューに出ない（従来は FS 順依存の無作為な集合だった）。
  - `ls`・repo map の truncation で残る内容が変わる（決定論になるが、従来に慣れた使用者には挙動変更）。
  - `CodebaseRulesCache` に公開メソッドを増やしたため、部分モックを持つ既存テスト
    （`doLoadConfig.vitest.ts`）の同時更新が必須になった。
  - ripgrep 経由の glob/grep 結果の並びは `listDir`/`walkDir` を通らないため、この決定では安定化しない。
  - `SKILL.md` の作成・削除は config reload をトリガーしないため、一覧の**鮮度**問題は残る（別テーマ）。
