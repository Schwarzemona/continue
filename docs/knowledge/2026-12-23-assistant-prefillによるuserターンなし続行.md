---
name: assistant-prefillによるuserターンなし続行
copyright: © 2026 Schwarzemona All rights reserved.
---

# assistant-prefillによるuserターンなし続行

## 仕組み

会話末尾に途中で切れた assistant メッセージを残したままリクエストすると、多くの provider はそこから続きを生成する(assistant prefill / content continuation)。user ターンを挟まないため、切断回答への「続き」に自然に使える。

## provider 別の対応

- Anthropic: 公式に prefill 対応。ただし **temperature=1 必須**、最終 assistant メッセージに **thinking / tool_use / redacted_thinking ブロックを含められない**(reasoning 有効時は直前の thinking が同一 assistant メッセージにマージされるため最終メッセージが prefill 不可になる)。
- Gemini: 公式対応(末尾の model turn への content continuation)。
- OpenAI: 非公式(旧 `continuation` パラメータは廃止)。末尾 assistant は概ね prefix continuation として効くが保証はない。
- Ollama / LM Studio 等の OpenAI 互換: 概ね動作。

## このコードベースでの事実

- `sessionSlice` の `streamUpdate` は、届いた delta が末尾 history item と同一 role なら**新規 item を作らず既存メッセージへ追記**する。そのため user メッセージを追加せずに `streamNormalInput` を呼ぶだけで「同じ回答への続き追記」UX が成立する。
- `streamNormalInput` 自体は history を読むだけで、user / assistant メッセージの追加は呼び出し側(`streamResponseThunk` 等)の責務。オプション追加だけで prefill 送信に対応できる。
- `constructMessages` は末尾の assistant メッセージをそのまま保持する。`countTokens.ts` の `extractToolSequence` も末尾 assistant / thinking を許容するため、prune 処理は末尾 prefill を通す。
- `Anthropic.ts` の `convertMessages` は連続する assistant / thinking を 1 つの MessageParam にマージする。末尾 continuation 時に thinking が最終メッセージへ混入しない設計が必要。
- `ResponseActions`(回答下のアクション欄)は末尾 item だけでなく「次の item が user の履歴途中の assistant」にも表示される。会話末尾でのみ成立する操作(continuation など)をボタン化するなら、クリックされた index が末尾かをガードする必要がある。
- 「句読点で終わっているか」の truncation ヒューリスティックは切断検出には不十分で、句読点境界での意図しない停止を検出できない。末尾ターンの続行ボタンは判定と無関係に常時表示する方が実用的。
