---
name: ADR-077 Claude形式グローバルスキルは~/.claude/skillsへ解決する
copyright: © 2026 Schwarzemona All rights reserved.
---

# 077 - Claude形式グローバルスキルは~/.claude/skillsへ解決する

## 状態

受理済み(2026-12-22)

## 背景

`core/config/markdown/loadMarkdownSkills.ts` の `.claude/skills` 走査は、グローバル分として `getGlobalFolderWithName(SKILLS_DIR)` を使っていた。この関数は `path.join(getContinueGlobalPath(), name)` を返すため、実際には `~/.continue/skills` を指す。

同じ `~/.continue/skills` は `getAllDotContinueDefinitionFiles({ includeGlobal: true, ... }, "skills")` 側でも走査済みで、グローバルスキルが 2 回登録されていた。`read_skill` のツール説明欄には 8 件の実スキルが 10 件（グローバル 2 件が 2 回ずつ）列挙され、トークン浪費と LLM への混乱を招いた。加えて Claude Code 形式の `~/.claude/skills` はどこからも読まれていない。

上流 Continue 本体（コミット `85759451c "load skills from .claude directory"`）時点から存在する構造で、fork が持ち込んだ問題ではない。

## 決定

1. **Claude 形式のグローバルスキルディレクトリは `os.homedir()/.claude/skills` に解決する**。`getGlobalFolderWithName()` は Continue 専用グローバルの解決関数であり、`.claude` の解決には使わない。
2. **`~/.continue/skills` の二重走査を廃止する**。Continue 形式のグローバルは `getAllDotContinueDefinitionFiles` 側に一任し、`.claude` 経路は `.claude` のみを走査する。
3. **スキャン対象ディレクトリの決定を `getClaudeSkillsDirs(ide)` として export する**。走査（`getClaudeSkillFiles`）とパス決定を分離し、パス決定を環境非依存でテスト可能にする。
4. **`.claude` 経路は `SKILL.md` だけを走査・読み取りする**。`.md` 全体を拾ってから呼び出し側で絞る形は廃止する。
5. **一覧の並び順と name 単位の重複排除は本 ADR の対象外**。ADR-076 の二層方針（`canonicalizeSkills` / `uniqueRulesBySourceFile` + `getAvailableRules`）に従う。本 ADR は「どのディレクトリを読むか」のみを決定する。

## 影響

- プラス:
  - 説明欄の件数が実件数と一致し、重複によるトークン浪費が消える（本ワークスペースで 10 → 8 件）。
  - `~/.claude/skills` が有効になり、Claude Code 資産をそのまま流用できる。
  - 各 `SKILL.md` の `readFile` + parse が 1 回になる。`CountingFileSystemIde` で回数を固定できる。
  - パス決定が export されたことで、`~/.claude/skills` を含むことと `~/.continue/skills` を含まないことを、ファイル配置に依存せず検証できる。
- マイナス:
  - `~/.claude/skills` は `CONTINUE_GLOBAL_DIR` の影響を受けない。テストでこのパスを隔離できず、`getClaudeSkillsDirs` の検証は期待パスとの文字列比較になる。
  - `~/.claude/skills` に同名スキルを置くと Continue 形式グローバルと競合する。解決は ADR-076 の登録経路順（ワークスペース → グローバル `.continue/skills` → `.claude/skills`）の先頭優先に依存する。
  - 上流追従でこの修正が失われやすい（上流は依然 `getGlobalFolderWithName` を使う）。追従時は `getClaudeSkillsDirs` のグローバル分を確認する。
- 関連:
  - `.continue/adrs/076-一覧の決定論化はwalkDir正準順化とname整列の二層で行う.md`
  - `.continue/knowledge/2026-12-22-ツール説明欄の一覧重複はスキャン経路の重複が原因.md`
  - `.continue/knowledge/2026-12-22-vitestのCONTINUE_GLOBAL_DIR隔離でグローバル設定をテストする.md`
