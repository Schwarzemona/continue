# ADR 022: Windows の大規模コミットは pre-prettier + --no-verify で行う

## 状態

受理済み（2026-11-27）。

## 背景

フォークは husky + lint-staged でコミット時に `prettier --write` を強制するが、サルベージのように数百ファイルを一度にステージすると、lint-staged が prettier へ渡す引数が Windows のコマンドライン長上限を超え「The command line is too long」でフックが全滅し、コミットが不能になる。リポジトリの整形要件自体は維持したい。

## 決定

- 大量ステージが予想されるコミットでは、**コミット前に手で整形する**: 対象ツリーの glob で `npx prettier --write "<glob>"` を実行し（`.prettierignore` を確認。`packages/continue-sdk` はignore 済み）、その後 `git commit --no-verify` でフックを回避する。
- 通常の規模のコミットでは従来どおりフックに委ねる（`--no-verify` は例外手順であり既定にしない）。
- 回避した整形は CI（format:check）で担保される前提だが、push 前に `npm run format:check` を自前で走らせることを推奨する。

## 影響

- プラス: Windows で大規模サルベージ系のコミットが可能になる。フック破損の間、整形の等価性は prettier 直接実行で保たれる。
- マイナス: フックという最後の安全網を一時的に外すため、整形忘れのリスクは自己責任。lint-staged の Windows ARG 長問題自体は未解決（上流課題として残置）。
- 関連: テーマアーカイブ `2026-11-27-CLIサルベージとSDK移植ビルド.md`。
