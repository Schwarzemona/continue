---
name: multi_editのold_string空文字は先頭へ挿入される
copyright: © 2026 Schwarzemona All rights reserved.
---

# multi_editのold_string空文字は先頭へ挿入される

`multi_edit` / `single_find_and_replace` の `old_string` が空文字だと、削除や無操作にはならず**最初にマッチした位置（通常ファイル先頭）へ new_string が挿入される**。ブロック削除を企図して old_string を空にすると、関数本体や import ブロックがファイル先頭へ複製される事故になる。

## 事故例（2026-12 のプロバイダ削減で2回発生）

- `utils.js` の `copyScripts()` 削除で old_string を空にし、関数定義が先頭へ再挿入された。
- `commands.ts` で同様に `navigateTo` ブロックが先頭へ複製された。

## 正しい手順

1. 削除でも old_string には**削除対象のブロックそのもの＋前後の一意なコンテキスト行**を含める。
2. 誤挿入に気づいたら即 `read_file` で先頭を確認し、「挿入ブロック＋直後行」を old_string とする置換で削除する。
3. 巨大ブロックの削除は old_string 一致より**行番号スライス**（node で `split('\n')` して splice し `join`）が確実。CRLF 化を防ぐため書き戻し後は `npx prettier --write` で正規化する。

## 教訓

- old_string は必ず実在する非空文字列。空文字・空白のみは禁止。
