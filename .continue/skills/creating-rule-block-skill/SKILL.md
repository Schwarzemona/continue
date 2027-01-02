---
name: creating-rule-block-skill
description: assistantがルールを作成するときに取得するスキル
copyright: © 2026 Schwarzemona All rights reserved.
---

# assistantがルールを作るときに守ること

- alwaysApply: false
- globs: このルールが適用されるファイルパターンを指定してください（例: ['**/\*.{ts,tsx}'] または ['src/**/_.ts', 'tests/\**/_.ts']）
- regex: ファイル内容にマッチする正規表現パターンを指定してください。ルールは、内容がパターンに一致するファイルに対してのみ適用されます（例: Reactフックの場合は 'useEffect'、クラス定義の場合は '\bclass\b'）
- description: **具体的に記述し、重要な用語を含めてください。** ルールが何を行うのかと、使用すべき特定のトリガー/コンテキストの両方を含めてください。
- name: 番号 + 名前には動名詞（動詞 + -ing）の使用を検討してください。`name` フィールドには文字、数字、ハイフンのみを使用する必要があることに注意してください。
- nameの番号帯は以下のとおりとする。xは他のルールと重複しない数字を記入する。
- `0x`: 全体ルール
- `1x`: ツール関連
- `2x`: Git関連
- `3x`: ドキュメント関連
- `4x`: コード関連
- `5x`: レビュー関連
- `6x`: 言語関連
- `7x`: リリース関連
- `8x`: ルール関連
- `9x`: セッション関連
- rule: Markdown形式で記述してください
- サンプル

```markdown
---
name: 11-aaa
description: bbb
alwaysApply: false
globs: ["**/XXX/*.md"]
regex: ["YYY", "ZZZ"]
---

# 11-aaa

- ルール
```
