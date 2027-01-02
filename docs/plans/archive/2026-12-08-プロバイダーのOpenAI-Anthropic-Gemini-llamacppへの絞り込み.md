---
name: プロバイダーのOpenAI-Anthropic-Gemini-llamacppへの絞り込み
copyright: © 2026 Schwarzemona All rights reserved.
---

# プロバイダーのOpenAI-Anthropic-Gemini-llamacppへの絞り込み

## テーマの目的

LLMプロバイダーサポートを openai / anthropic / gemini / llama.cpp の4つ（＋Transformers.js埋め込み）に絞り込み、それ以外のコード（約60プロバイダークラス、約25アダプター）を削除する。

## テーマのコンテキスト

- このフォークは開発終了したContinueの上流を日本語化するもので、メンテ対象の縮小が目的
- llama.cppユーザー（min_p/mirostatのサンプリングを使用）がOllamaではなくllama.cpp系を常用
- 調査で core/llm/llms に67クラス、openai-adapters/src/apis に約30アダプター、gui providers.ts に54プロバイダが存在ことを確認
- hub/marketplaceと core/protocol のollama関連メッセージは既に非存在（影響なし）
- デフォルト埋め込みは拡張バンドルのTransformers.js（all-MiniLM-L6-v2）でプロバイダ削減の影響を受けない

## テーマの作業計画

1. 影響ファイルの完全監査（core / packages / gui / extensions/vscode / テスト / スキーマ）
2. LlamaCpp.ts の再定義: `class LlamaCpp extends OpenAI`（apiBase: /v1/既定）＋ modifyChatBody で min_p / mirostat / top_k を注入。レガシー /completion は廃止 → **完了**
3. core の削除: llms/* の未採用クラスと llms/index.ts の LLMClasses、autodetect の未採用検出 → **完了**（関連する ollama/lemonade 分岐・エラーマッピング・onboarding 既定も併せて整理）
4. packages: openai-adapters types.ts の union 整理、apis/* 削除 → **完了**（config-types / config-yaml は provider が自由文字列（config-yaml の schemas/models.ts は provider: z.string()）で削減対象なし）
5. gui: providers.ts / models.ts / AddModelForm / errorAnalysis の縮小、Ollamaオンボーディング（OllamaStatus, OllamaModelDownload, OnboardingLocalTab）のllama.cpp手順への書き換え → **完了**（config-yaml は provider が自由文字列で変更不要と確定）
6. extensions/vscode: config_schema.json、commands.ts、errorHandling.ts の整理 → **完了**
7. 型チェック（npm run tsc:check）と各ディレクトリのテスト実行 → **完了**（core tsc 0 / jest 646件 / vitest 1454件、vscode tsc 0 / vitest 86件、gui tsc 0 / vitest 63件、prettier・eslint clean）
8. dead 表記整理: toolSupport.ts の capability 表を anthropic/openai/gemini の3鍵に縮小（526→98行）、config/validation.ts は provider 自由文字列で変更不要と確認 → **完了**
9. Gemini の推論（思考）表示: thought パートを reasoning_content へ分離し、リクエスト側は thinking_summaries / thinkingLevel へ統一 → **完了**（コミット fafee5ebb / 5836697d9）
10. 最終コミット → **完了**（`ebee4f1c5` refactor: narrow LLM provider support to OpenAI/Anthropic/Gemini/llama.cpp。2026-12-08 テーマ完了）

## テーマでの問題

- （部分解決）削除順序による中間破損は、core 内部の参照（core.ts・fetchModels・llm/index・onboarding・vscode commands）を同一歩で削除することで回避できた
- （解決）toolSupport.ts の capability 表は anthropic/openai/gemini 以外を削除し完了。config/validation.ts は調査の結果 provider 名のハードコードが無く対象なしと確定
- （解決）extensions/vscode の package.json の startLocalOllama/startLocalLemonade は fork で既に除去済みと判明。errorHandling.ts は Lemonade/Ollama 専用処理のみで構成されており、廃止プロバイダの dead code として削除。llama.cpp 用の代替ハンドラは @continuedev/fetch に固有接続エラー文言が無く、投機実装を避けて設けない
- （解決）Gemini で推論が表示されない問題は3層が重なっていた: (1) autodetect の modelSupportsReasoning に gemini 分岐が無く推論トグルが描画されず options.reasoning が false、(2) thinkingConfig 未送信で thought パート自体が返らない、(3) 返っても processStreamResponse が part.text を無条件に content へ yield し回答本文へ混在
- （誤り訂正）core/llm/llms/Gemini.ts を dead code と断定したのは誤り。useOpenAIAdapterFor に "streamComplete" が無いため streamComplete() → _streamComplete → _streamChat → processGeminiResponse は生存経路で、呼び出し元は core/edit/recursiveStream.ts・commands/slash/built-in-legacy/cmd.ts・autocomplete/generation/CompletionStreamer.ts

## 問題に対し試行したこと

- 実在コードの調査により、chatストリーミングが BaseLLM.streamChat → modifyChatBody → openaiAdapter（openai SDKが未知キーをそのままserialize）の経路であることを確認。llama-serverのOpenAI互換エンドポイントは min_p 等の仕様外フィールドを受容するため、modifyChatBodyオーバーライドで注入可能
- 拡張フィールドの型付けで `interface extends ChatCompletionCreateParams` は TS2312（union typeの静的メンバ不明）で失敗。交差型の type alias（`ChatCompletionCreateParams & { min_p?: number; ... }`）で解決
- LlamaCpp.ts の再定義と OpenAI.ts の chat_template_kwargs 注入の `(body as any)` 排除を実施。tsc:check・OpenAI.vitest.ts（11件）・eslint すべてクリーン
- step3 実施: core/llm/llms から未採用66ファイルを削除し LLMClasses を [Anthropic, Gemini, LlamaCpp, OpenAI, Mock, Test] に縮小。autodetect の3配列を4プロバイダへ刷新（llama.cpp を HANDLES_TEMPLATING / SUPPORTS_IMAGES に追加、PARALLEL は anthropic/gemini）
- llm/index.ts から ollama/lemonade 専用エラーマッピング・ECONNREFUSED 分岐・supportsCompletions の apiBase 例外リストを削除。util/ollamaHelper.ts・util/lemonadeHelper.ts を削除。core.ts の listModels の Ollama/Lemonade フォールバックと vscode commands.ts の startLocalOllama/startLocalLemonade も除去
- fetchModels.ts の fetchOllamaModels/fetchOpenRouterModels と switch 分岐を削除。onboarding.ts の local 既定を llama.cpp に切替（embed エントリ廃止＝Transformers.js 既定に委ねる）。CompletionProvider/NextEditProvider の mistral/openrouter 分岐削除
- テスト追随: llm.test.ts から Azure/Mistral を削除、llm/index.test.ts のプロバイダ総当たりを「LLMClasses に存在するものだけ filter」へ変更し supportsCompletions/supportsPrefill 検証を新挙動へ更新、supportsFim.test.ts と openai-test-utils.ts・OpenAI-compatible*.vitest.ts は削除
- openai-adapters 整理: apis/ から未採用19アダプター＋ AiSdk/vercel 関連4ファイルを削除。constructLlmApi は openai/anthropic/gemini/llama.cpp/mock のみに縮小（llama.cpp 既定 apiBase は http://127.0.0.1:8080/v1/）。types.ts の LLMConfigSchema も4分岐 union へ再定義
- openai-adapters の BaseConfig に `env: z.record(z.string(), z.unknown()).optional()` を追加。core が constructLlmApi へ env を渡すため、env を持つ分岐を削除したことで生じる過剰プロパティエラーを回避
- openai-adapters テスト: asksage/vercel 系と cli-tools.test.ts（AiSdk 専用）を削除、main.test.ts は openai/anthropic/gemini live＋ llama.cpp/openai baseURL 検定に刷新。package.json から @ai-sdk/_・ai・@aws-sdk/_・google-auth-library を除去し npm install → npm run build で dist 再生成
- gui 整理: providers.ts を openai/anthropic/gemini/llama.cpp の4項目に全面書き換え（llama.cpp は apiBase 既定 http://127.0.0.1:8080/v1/、AUTODETECT パッケージのみ）。models.ts は保持31モデルのみで行番号スライス再構成（3328→約470行）。fetchProviderModels.ts は ollamaStaticModels / openrouter 処理を廃止し、initializeDynamicModels を llama.cpp の /models 動態取得に変更
- gui オンボーディング: OnboardingLocalTab を「llama.cpp 入手→llama-server 起動→models/fetch で接続検出」の3段手順に書き換え。OllamaStatus / OllamaModelDownload / OllamaCompletedStep / svg/OllamaLogo を削除、OnboardingCardTabs の LOCAL タブアイコンは ComputerDesktopIcon へ。utils.ts の OllamaConnectionStatuses を除去
- gui 分岐: streamNormalInput.ts の ollama 例外（reasoning budget 非送信）を削除し他プロバイダと統一、errorAnalysis.ts の ollama ツール呼び出し解析エラー文言を削除。テストは groq/ollama/deepseek 例を gemini/llama.cpp/openai に置換（gui 63件パス）
- config-yaml の schemas/models.ts は provider: z.string() で union が無く、gui の providers.ts はモデル選択専用（config-yaml の provider 型へ非依存）と判明。packages 側に provider 列挙は存在しない
- step6 実施: errorHandling.ts を削除し全 call site（completionProvider.ts の onError、webviewProtocol.ts の catch、VsCodeMessenger.ts の reportError ハンドラ、manager.ts の2箇所を無条件 throw へ簡素化、ContinueCompletionProvider.vitest.ts の vi.mock）から除去。gui は reportError を一切 post していないためレポート経路自体が dead
- step6 実施: commands.ts から "continue.installModel" と installModelWithProgress（ollama ランプル専用、gui に呼び出し経路なし）を削除。core/util/start_ollama.sh を削除し、vscode scripts（prepackage.js の filesToCopy、utils.js の copyScripts とその export、prepackage-cross-platform.js の import/呼び出し）から参照を除去
- config_schema.json: provider enum を [openai, anthropic, gemini, llama.cpp] に縮小（markdownEnumDescriptions は ユーザーが並行整理）。ollama 専用オプション（numThreads/useMmap/keepAlive/numGpu）削除、ollama の model 候補 if/then ブロック削除、tabAutocompleteModel 既定を provider llama.cpp / model qwen2.5-coder-1.5b-instruct に更新
- provider 名は core の `LlamaCpp.providerName = "llama.cpp"`（スペース・ドット付き）が正本。schema や設定に "llamacpp" と書くと LLMClasses.find が失敗して読み込み落ちになるので表記統一が必須
- step7 実施: toolSupport.ts を行番号スライスで526→98行に縮小（azure/cohere/vertexai/xAI/bedrock/mistral/ollama/lmstudio/sambanova/inception/deepseek/watsonx/openrouter/clawrouter/zAI/moonshot/novita/ovhcloud 鍵を削除）。llama.cpp の鍵は未追加（tool capability 検出の投機 heuristic を回避し、capabilities.tools の明示設定で対応）
- step7 実施: CompletionProvider/NextEditProvider の ERRORS_TO_IGNORE から ollama 専用文言 "unexpected server status" を削除。createNewAssistantFile.ts のテンプレ ollama モデルを llama.cpp（qwen2.5-coder-1.5b-instruct + apiBase http://127.0.0.1:8080/v1/）へ置換。core/package.json から未使用 ollama npm 依存を削除し npm install で lock 更新
- toolSupport.test.ts は削除済み provider の describe を ユーザーが削除（31件 green）。reasoningEfforts.vitest.ts の "providers without effort support" 検証は modelFor("ollama") → modelFor("llama.cpp") に置換
- アダプタ側（packages/openai-adapters/src/apis/Gemini.ts）: processStreamResponse で part.thought を見て、ChatCompletionChunk.Choice.Delta に存在しない reasoning_content を GeminiReasoningDelta（extends Delta）で yield。コアの fromChatCompletionChunk（openaiTypeConverters.ts:368-374）が reasoning_content のある delta を thinking メッセージへ変換するため、アダプタは OpenAI 系の慣習（Anthropic だけが role:"thinking" を直接 yield）に合わせて最小変更で済む
- thoughtSignature のみの chunk（text 無し）は content も reasoning_content も持たず fromChatCompletionChunk が undefined を返すので無害。openAIAdapterStream は finish_reason を参照しないため chatChunkFromDelta の既定 "stop" も影響しない
- chatCompletionNonStream は chunk を文字列へ畳んで ChatCompletion を合成していたため、reasoning を別変数に集約して message.reasoning_content として付与（fromChatResponse:293-296 が thinking へ変換）。テストは fakeGenAI（models.generateContentStream を async generator で差し替え）で thought / thoughtSignature の2ケース
- ネイティブ経路（core/llm/llms/Gemini.ts processGeminiResponse）: thought: true の text を thinkingParts に集め assistantMessage の前に role:"thinking" を yield。gemini-types.ts の GeminiTextContentPart に thought? / thoughtSignature? を追加
- convertArgs は thinkingBudget / reasoningBudgetTokens をやめ、resolveReasoningEffort(options)（既定 medium）で thinking_summaries:"auto" + thinkingLevel に統一。finalOptions の any を GeminiGenerationConfig へ置換し GeminiThinkingConfig を型追加（アダプタ側 _convertBody と同一形）
- デッド削除: removeSystemMessage（core/gui/vscode に参照ゼロ）、_embed（useOpenAIAdapterFor に embed があり constructLlmApi が gemini で必ず GeminiApi を返すため core/llm/index.ts:1276 が到達不能）、streamChatBison と bison 分岐（ユーザーが削除）
- 推論トグル: autodetect.ts の modelSupportsReasoning を completionOptions.reasoning の上書き判定のみ残し既定 true へ簡素化（ユーザー編集）。modelSupportsImages も既定 true、toolSupport.ts のモデル別 heuristic も併せて撤去

## このテーマで分かった情報

- core のテスト実行系: jest は `npm test -- <path>`（IGNORE_API_KEY_TESTS=true でAPIキー試験をスキップ）、vitest は `npm run vitest`。step3 後に jest 688件・vitest 1454件すべて緑、core/vscode/gui の tsc:check もクリーン
- PowerShell の Set-Content/Get-Content は CRLF に変換される（リポジトリは LF）。Bulk な行スプライス後は `npx prettier --write` で正規化必須。大きなブロック削除は old_string 一致より行番号スプライスが確実
- llm-info の allModelProviders は削除済みプロバイダを列挙し続けるため、llm/index.test.ts のような「全プロバイダ総当たり」テストは filter 方式にしておくと step4（packages整理）でも壊れない
- openai-adapters は dist 経由で core が参照するため、編集後は `npm run build` で dist 再生成が必須（忘れると core が古い型・古い switch を実行する）。テストは `npx vitest run`＋IGNORE_API_KEY_TESTS=true
- config-types / config-yaml とも provider は自由文字列（config-yaml の schemas/models.ts は provider: z.string()）で union 列挙は存在しない。gui/providers.ts はモデル選択 UI 専用にすぎず config-yaml の provider 型には依存しないため、packages 側に削減作業は無い
- extensions/vscode の検証系: `npm run tsc:check` と `npx vitest run`（単発。`npm test` は vitest run で単発だが npx 直呼びでも可）。step6 後 6ファイル/86件 green
- IDE バッファとディスクの保存タイミングずれで findstr（ディスク）と read/grep（バッファ）の結果が食い違うことがある。config_schema.json のような巨大 JSON の検証は `node -e "JSON.parse(...)"` が速くて確実

- config-typesのCompletionOptionsに minP/mirostat は存在するが mirostat_tau/mirostat_eta は無い
- LlamaCpp.tsは現行ではレガシー /completion の _streamComplete のみ実装（chat/embed/fim無し）
- Ollama.tsは api/generate / api/chat / api/pull / modelMap / ModelInstaller などOllama固有APIに深く結合しており移植対象外
- llama.cpp互換の openai-ish プロバイダ（ollama/lmstudio/vllm等）は OpenAIConfigSchema の union に列挙されている
- Gemini の thought パートは candidates[].content.parts[] に thought: true で入る（@google/genai の Part.thought / Part.thoughtSignature。GenerateContentResponse.get text() の doc で確認）。ThinkingConfig は SDK 型が camelCase（thinkingLevel）だが要約指定は thinking_summaries（snake_case）。SDK は thinkingConfig を透過するのみで検証しない（thinkingLevel の enum 検証は tuning 用パス）
- GUI の会話は BaseLLM.streamChat → openaiAdapter.streamChat（core/llm/index.ts:1105-1114 で resolveReasoningEffort → body.reasoning_effort）とアダプタで完結。core/llm/llms/*.ts のネイティブ実装は useOpenAIAdapterFor に列挙されていない要求types（gemini では streamComplete）経由でのみ走る
- 推論トグルの状態は sessionSlice.hasReasoningEnabled（ParallelListeners.tsx:91-104 で supportsReasoning && !isReasoningDisabled && wasReasoningPreviouslyEnabled）。streamNormalInput.ts:80-86 は provider が getSupportedReasoningEfforts に無いとき reasoningBudgetTokens（既定2048）を送るため、gemini は強度一覧がある側で budget は未使用
- Gemini 編集後の検証手順: packages/openai-adapters で npx vitest run（89件）→ npm run build（dist 再生成、dist/apis/Gemini.js に reasoning_content が入る）→ core で npm run tsc:check と IGNORE_API_KEY_TESTS=true npm test -- llm/toolSupport llm/autodetect

## このテーマで新しく決めたこと

- 採用プロバイダ: openai / anthropic / gemini / llama.cpp ＋ Transformers.js埋め込み。OllamaとLlamafileは削除
- LlamaCpp は OpenAI 継承で /v1/* に統一し、min_p/mirostat/top_k は modifyChatBody 注入（レガシー /completion 廃止）。chat/embed/listModels/fim は基底から無償获得
- API拡張フィールド注入に `(body as any)` は使用禁止（過去のフォーク実装は悪い例として刷新済み）。交差型aliasによる型付けを正規の手順とする
- ローカルLLM向けハック（chat_template_kwargs.enable_thinking等）は OpenAI.ts に置かず llama.cppプロバイダクラスへ置く。OpenAI.tsはupstream準拠の動作に戻した
- enable_thinking の条件: body.reasoning_effort の有無で切替（adapter経路のBaseLLM.streamChatは resolveReasoningEffort→modifyChatBodyの順なのでmodifyChatBody時点で参照可能）
- 注意: 従来 chat_template_kwargs が適用されていた「provider: openai で llama-server を指す qwen/gemma config」は enable_thinking 制御が外れる。llama.cpp プロバイダへの移行が前提
- 2026-01 時点: LlamaCpp.ts 再定義済み、OpenAI.ts の chat_template_kwargs も交差型aliasへ置換済み
- core の onboarding local 既定は llama.cpp（chat llama-3.1-8b-instruct / autocomplete qwen2.5-coder-1.5b-instruct）。embed は既定の Transformers.js に委ねる
- supportsCompletions は `useLegacyCompletionsEndpoint !== false` のみ。supportsPrefill は anthropic のみ
- openai-adapters の adapter は openai/anthropic/gemini/llama.cpp/mock の4+1のみ。llama.cpp の既定 apiBase は core の LlamaCpp クラスと揃え http://127.0.0.1:8080/v1/
- config-yaml / config-types は provider を列挙しておらず自由文字列のみ。プロバイダ削減は core / openai-adapters / gui の3層で完結し、packages の schema 変更は不要
- 推論テキストの流し先: アダプタは delta.reasoning_content を出し、コアの fromChatCompletionChunk / fromChatResponse が thinking メッセージへ変換する。アダプタが role:"thinking" を直接 yield するのは Anthropic 経路のみ
- Gemini の思考リクエストは thinking_summaries:"auto" + thinkingLevel（強度）で統一。thinkingBudget / reasoningBudgetTokens は旧世代用として使わない
- thinkingLevel の xhigh は gemini の強度一覧に残す（非対応の組合せは API のエラーに委ねる方針は reasoningEfforts.ts:4-6 のコメントどおり）
- core/llm/llms/Gemini.ts の convertArgs は private（VertexAI.ts は削除済み）。capability 判定（reasoning / images / tools）はモデル別 heuristic をやめ、既定 true ＋ capabilities / completionOptions の明示上書きのみ
