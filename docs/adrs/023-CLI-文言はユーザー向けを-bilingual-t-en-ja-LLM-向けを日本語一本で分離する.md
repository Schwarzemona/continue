# ADR 023: CLI 文言はユーザー向けを bilingual t(en, ja)、LLM 向けを日本語一本で分離する

## 状態

受理済み（2026-11-28）。

## 背景

CLI（`extensions/cli`、約 3.6 万行）の表示言語を日本語化する必要があった。ユーザー向け文言（コンソール出力、エラー、TUI、flag 検証、throw メッセージ）はテストの文字列アサーション（単体・e2e 共）に大量に使われており、翻訳するとアサーションが壊れる。一方、ツール `description` や systemMessage など LLM へ送信される文言はテストのparse 依存は薄く、ユーザーの言語環境で送るべきだが、英文リテラル（`name`、パラメータ名、列挙値、git trailer、比較マーカー）を訳すと機能参照が壊れる。表示と LLM 送信で最適な言語戦略が異なるのが問題だった。

## 決定

- **ユーザー向け文言は bilingual 併存**: `t("English", "日本語")` をインラインで書き、英語原文を source に残す。言語は `src/i18n.ts` が `CONTINUE_LANG` → test/CI 環境なら en 固定 → OS locale の順で判定。テストは常に en を得るため英語アサーションは無変更で維持できる。
- **LLM 送信専用文言は日本語一本**: ツール `description` 本体・parameters の `description`・systemMessage の自然文ブロックから `t()` を排除し日本語リテラルのみとする。テスト期待値（`systemMessage.test.ts`, e2e の `"JSON 出力モード"` 等）は ja へ追随させた。
- **英文リテラルは翻訳対象外**: `name`・パラメータ名・列挙値（`PLANNING` 等）・`<env>` キー・`Co-Authored-By` trailer・コマンド例は英文のまま。
- **parse マーカーは双语でも英字リテラル維持**: `Diff:` / `Stderr:` / `Task list status:` / `Successfully created file` 等は訳文内に 그대로残す。言語切替に依存する比較は双语マーカー配列（`AUTO_COMPACT_MARKERS`）を export して行い、`includes` 直書きを禁止する。

## 影響

- プラス: 英語ロケールユーザーの動作を壊さない（原文が常に第一引数）。テストの en アサーションと ja 翻訳が同居し、回归検出が容易。LLM への指示は日本語で明確にかける。
- マイナス: source 内に文言が 2 倍見える（bilingual）。e2e の systemMessage アサーションは pure ja になったため、LLM 文言を再度双语化すると e2e が壊れる（単一言語であることが前提）。翻訳漏れは言語ごとにしか表面化しない。
- 関連: テーマアーカイブ `2026-11-28-CLI日本語化.md`（コミット `4e36c5f1e`）、ナレッジ `2026-11-28-CLIのi18n機構とテスト環境での言語固定.md`。
