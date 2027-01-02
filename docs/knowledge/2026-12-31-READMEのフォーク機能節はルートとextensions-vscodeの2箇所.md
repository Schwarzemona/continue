---
name: READMEのフォーク機能節はルートとextensions/vscodeの2箇所
copyright: © 2026 Schwarzemona All rights reserved.
---

# READMEのフォーク機能節はルートとextensions/vscodeの2箇所

フォーク機能を列挙した「このフォークの主な機能」節（ローカライズ / LLM・モデル対応 / ツール / コア動作 / UI などの見出し）は、`README.md` と `extensions/vscode/README.md` の**両方**に同一内容で存在する。

新ツールの追加など機能を変更したら、両方の該当節へ同じ追記をすること。片方だけの更新は記述の食い違いになる。`FORK_CHANGES.md` と違い、README は手動編集対象（pre-commit の自動生成対象ではない）。
