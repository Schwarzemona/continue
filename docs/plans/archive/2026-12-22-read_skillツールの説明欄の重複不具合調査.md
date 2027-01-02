---
name: read_skillツールの説明欄の重複不具合調査
copyright: © 2026 Schwarzemona All rights reserved.
---

# read_skillツールの説明欄の重複不具合調査

## テーマの目的

`read_skill` ツールの説明欄（description）に不具合がないか、取得可能スキル一覧が正しく構築されているかを検証する。

## テーマのコンテキスト

- システムプロンプト上の `read_skill` 説明欄には 10 件のスキルが列挙されていた。
- 実在するスキルは以下の 8 件のみ。
  - ワークスペース `.continue/skills/`（6件）
    `bigger-picture-description`, `colors`, `docs-style`, `react-best-practices`, `typescript-coding`, `typescript-testing`
  - グローバル `~/.continue/skills/`（2件）
    `creating-rule-block-skill`, `writing-commit-messages-skill`
- 説明欄では `writing-commit-messages-skill` と `creating-rule-block-skill` が 2 回ずつ出現していた。

## テーマの作業計画

1. `core/tools/definitions/readSkill.ts` の description 生成ロジックを確認する。
2. `core/config/markdown/loadMarkdownSkills.ts` のスキャン対象ディレクトリを特定する。
3. `core/config/loadLocalAssistants.ts` の `getAllDotContinueDefinitionFiles` と比較する。
4. git 履歴で fork 由来か上流由来かを切り分ける。
5. 実ファイル（SKILL.md）の frontmatter と一覧の一致を確認する。
6. 修正の要否をユーザーへ確認する。
7. B案（採用決定）を実装し、回帰テストで検証する。
8. 軽微問題（SKILL.md の二重読み取り）も対処する。
9. ルールツール（`request_rule` / `loadMarkdownRules` 系）に同様の問題がないか調査する。

## テーマでの問題

### 問題1: グローバルスキルが 2 回登録され、説明欄に重複表示される

`loadMarkdownSkills.ts` が同じ `~/.continue/skills` を 2 回スキャンしている。

- 1回目: `getAllDotContinueDefinitionFiles({ includeGlobal: true, includeWorkspace: true }, "skills")` → `getDotContinueSubDirs` 内で `getGlobalFolderWithName("skills")` を追加
- 2回目: `getClaudeSkillsDir()` 内で `fullDirs.push(localPathToUri(getGlobalFolderWithName(SKILLS_DIR)))` → 同じ `~/.continue/skills` を追加

`skills` 配列に重複エントリが入り、`readSkillTool` の description 展開で 2 回出力される。

### 問題2: `.claude` のグローバルパスが `.continue` を指している

`getClaudeSkillsDir` はコメント上 `.claude/skills` を取得する意図だが、グローバル分は `getGlobalFolderWithName()`（= `getContinueGlobalPath()` 由来）を使うため `~/.continue/skills` になっている。本来 `~/.claude/skills` であるべきで、Claude Code 形式のグローバルスキルは読み込まれない。
（本環境では `~/.claude/skills` は存在しないため機能欠落は顕在化していない。）

### 問題3（軽微）: SKILL.md の二重読み取り

`getAllDotContinueDefinitionFiles` が content まで読み込んでいるのに `.map((file) => file.path)` で破棄し、後続ループで `ide.readFile(fileUri)` により再読している。

**対処済み**: `loadMarkdownSkills` が両スキャンの `{ path, content }` をそのまま再利用するようにし、ループ内の `ide.readFile` を削除した。併せて `getClaudeSkillFiles` 側のフィルタを `.md` 全部から `SKILL.md` 前に絞り、不要な走査・読み取りを削減した。

### 問題4: ルール一覧にも同名ルールの重複が表示される（対処済み）

`core/config/profile/doLoadConfig.ts` の `loadRules` は 3 経路（`.continuerules` ドットファイル / `.continue/rules` markdown / colocated `rules.md`）を `unshift` で連結するだけで重複排除がなく、`getRequestRuleDescription`（`core/tools/definitions/requestRule.ts`）も name の重複を排除しなかった。

probe で `.continue/rules/` に同名ルールを 2 件置き、一覧に `dup-name` が 2 行並ぶことを確認済み。`requestRuleImpl` は `find` で最初のみ返すため取得自体は正しい（read_skill と同一の挙動）。

なお skills 側のような「同一ディレクトリの二重走査」および「content 破棄による再読」はルール側に存在しない（`loadMarkdownRules` は `file.content` を直接使用し、走査経路は 1 つ）。

**対処済み**: 二層で解消した。

- `loadRules` に `uniqueRulesBySourceFile` を追加（同一ファイルの二重登録を防止。配列先頭側を優先するため `requestRuleImpl` の name 検索と同じ順序になる）
- `getAvailableRules` で name 単位の一意化（name 未設定のルールは従来どおり残す）

### 問題5（テーマ外の発見）: agent file が AGENTS.md 以外読まれない（対処済み）

`core/config/markdown/loadMarkdownRules.ts` の agent file ループで `break` が `if (exists)` の外（try 末尾）にあった。ため `AGENTS.md` が存在しない workspace では `AGENT.md` / `CLAUDE.md` が一切読まれない。catch 内コメント「continue to next file」と意図が矛盾している。

probe で `CLAUDE.md` のみ、`AGENT.md` のみの両ケースで `rules: []` となることを確認。上流コミット `1c4379651 "fix: markdown rules and top level agents"` 時点から存在する上流由来の不具合。

**対処済み**: `break` を `if (exists)` の中へ移し、`AGENTS.md → AGENT.md → CLAUDE.md` の優先順で最初に見つかった 1 件だけ使う挙動にした。

## 問題に対し試行したこと

- `.continue/skills` と `~/.continue/skills` を実際に列挙し、frontmatter の `name`/`description` を説明欄と突き合わせた → 名前・説明の内容自体はすべて正しく、欠落・誤記はない。
- `core/util/paths.ts` の `getGlobalFolderWithName` を確認 → `path.join(getContinueGlobalPath(), name)` であることを確認。
- `core/config/loadLocalAssistants.ts` の `getDotContinueSubDirs` を確認 → `includeGlobal: true` で `~/.continue/skills` が追加されることを確認。
- `git_log` / `git_show`（コミット `85759451c "load skills from .claude directory"`）で上流の実装を確認 → 上流時点で既に同じ重複構造が存在。fork 由来の変更ではない。
- `core/tools/implementations/readSkill.ts` を確認 → `skills.find()` で最初の一致を返すため、スキル内容取得自体は正しく動作する。
- B案を実装（`getClaudeSkillsDirs` を export 可能なヘルパーへ分離し、グローバル分を `os.homedir()/.claude/skills` へ変更）。
- 新規テスト `core/config/markdown/loadMarkdownSkills.vitest.ts` を作成し、旧挙動へ一時的に戻して失敗することを確認（回帰検知の実証）。旧挙動では 3 件失敗し、うち 1 件は `expected length 1 but got 2` で重複そのものを検知。
- 一時 probe テストで実ワークスペースの一覧を取得 → 修正後は 8 件（グローバル 2 件が 1 回ずつ）となり重複が消滅したことを確認。probe は検証後に削除済み。
- `npx vitest run config/markdown`（19 件成功）、`npx eslint`（対象 2 ファイルクリーン）、`npx prettier --check`、IDE の型エラーなしを確認。
- `npm run fork:notice:check` は `offenders=0`、`fork:notice:md` 実行で `FORK_CHANGES.md` の差分なし。
- 軽微問題の対処後、`CountingFileSystemIde`（`FileSystemIde` を継承して `SKILL.md` の `readFile` 回数を計測）で二重読み取りを計測するテストを追加。旧実装へ一時的に戻すと `expected 4 to be 2` で失敗することを実証。
- 最終検証: `vitest run config/markdown` 21件成功（うち新規 8件すべて実行）、`vitest run config/markdown tools` 385件成功 3 skipped、`eslint`・`prettier --check`・`core` の `tsc:check` クリーン。
- コミット `396f1d6a4` 完了。pre-commit hook により `FORK_CHANGES.md` へ新規テストファイルが追加済み（1015行目）で、`fork:notice:check` は `offenders=0`。
- ルール側調査のため一時 probe（`probeRules.vitest.ts`）を実行 → 一覧重複と agent file 不具合を確認後、probe は削除済み。
- 問題4・5 の回帰テストを作成し、3 か所を一時的に旧挙動へ戻して 4 件が失敗することを実証（agent file フォールバック 2 件、一覧 name 重複 1 件、sourceFile 二重登録 1 件）。
- 最終検証: `vitest run llm/llm.vitest.ts` の 14 件失敗は API キー未設定による既存の環境依存と確認。`IGNORE_API_KEY_TESTS=true` で core 全体を実行し 2100 件成功・失敗なし、`eslint`・`prettier --check`・`core` の `tsc:check` クリーン。
- コミット `25601c709` 完了。`FORK_CHANGES.md` には `loadMarkdownRules.vitest.ts`（1014行目）と `loadRules.vitest.ts`（1016行目）が登録済み。

## このテーマで分かった情報

- 説明欄の 10 件の並びは「workspace 6 件 → global 2 件 → global 2 件（重複）」の順であり、原因と完全に一致する。
- 実害は次のとおり限定的。
  - トークン浪費（約 2 エントリ分の無駄）と LLM への混乱
  - 同一ファイルの 2 回の readFile + parse
  - `SkillNotFound` エラー時の「利用可能なスキル」一覧にも重複が現れる
  - スキル内容の取得結果自体は正しい
- 重複は名前の衝突ではなく、パスのスキャン重複が原因。
- `core/test/vitest.global-setup.ts` が `CONTINUE_GLOBAL_DIR` を `core/test/.continue-test` へ差し替えているため、テスト実行時に実ホームの `~/.continue/*` は読まれない。テストでグローバルスキルを扱うには `.continue-test` 配下へ置く必要がある。
- `DEFAULT_IGNORE_DIRS` に `.claude/` は含まれていない（`.continue/` は含まれる）。`.claude/skills` は walkDir で正常に走査できる。
- 上流 Continue 本体にも同じ不具合が存在するため、上流追従時はこの修正が失われていないか確認が必要。
- `loadMarkdownRules` の agent file 処理は上流時点から `break` 位置が誤っており、`SUPPORTED_AGENT_FILES = ["AGENTS.md", "AGENT.md", "CLAUDE.md"]` のうち 1 件目しか実質機能しない。
- ルールの登録経路は 3 つ（`.continuerules` / `.continue/rules` / colocated `rules.md`）で、`walkDirs` が `.continue/` を除外するため同一ファイルが二重登録されることはない。名前の衝突は異なるファイル間でのみ起こりうる。

## このテーマで新しく決めたこと

- 修正方針は **B案**（ユーザーが選択）。`~/.claude/skills` を真のグローバルスキル場所とし、`~/.continue/skills` の二重走査を廃止する。
- `getClaudeSkillsDirs(ide)` を export し、スキャン対象ディレクトリ決定ロジックをテスト可能にする。
- `loadMarkdownSkills.vitest.ts` を追加し、次の 6 点を固定する。
  - `.continue/skills` と `.claude/skills` の両方から読めること
  - グローバルスキルが 1 回だけ登録されること
  - グローバル分が `~/.claude/skills` であり `~/.continue/skills` ではないこと
  - `SKILL.md` 以外の markdown はスキルとして扱わないこと
  - 各 `SKILL.md` の読み取りが 1 回であること
  - 読み取ったファイル本文が `content` として保持されること
- テストで `CONTINUE_GLOBAL_DIR` 隔離ディレクトリを利用する際は `hasIsolatedGlobalDir` でガードし、未隔離環境では `it.skipIf` でスキップする。
- ルールの一意化は二層で行うことを原則とする。
  - 登録時（`loadRules`）は `sourceFile` 単位のみ。name 単位で削ると glob が異なるルールまで失うため。
  - 一覧生成時（`getAvailableRules`）は name 単位。`requestRuleImpl` が name の先頭 1 件を返す挙動と揃える。
- agent file の優先順は `AGENTS.md → AGENT.md → CLAUDE.md` の最初に見つかった 1 件のみとし、ワークスペース単位で 1 件のみを採用する。

## 完了記録（2026-12-22）

- コミット
  - `396f1d6a4 fix(core): スキルの二重登録と SKILL.md 再読を修正`
  - `25601c709 fix(core): ルール一覧の重複と agent file 読込を修正`
- 本テーマの成果は ADR-076「一覧の決定論化はwalkDir正準順化とname整列の二層で行う」と統合済み。`canonicalizeSkills`・`compareNormalizedNames`・`uniqueRulesBySourceFile`・`getAvailableRules` の二層が実装され、`loadMarkdownSkills.ts` でも name 単位の dedup が適用されている。
- ADR-077「Claude形式グローバルスキルは~/.claude/skillsへ解決する」を受理済みで作成（パス解決の決定を固定し、上流追従での消失を防ぐ）。
- ナレッジ 2 件を作成。
  - `2026-12-22-ツール説明欄の一覧重複はスキャン経路の重複が原因.md`
  - `2026-12-22-vitestのCONTINUE_GLOBAL_DIR隔離でグローバル設定をテストする.md`
- 残課題（別テーマ）: `SKILL.md` の作成・削除が config reload をトリガーしない一覧の鮮度問題（ADR-076 の影響欄にも記載）。
