---
name: FORK_CHANGES
copyright: © 2026 Schwarzemona All rights reserved.
---

# このフォークで変更したファイル一覧 / Fork Change Notices

本リポジトリは [continuedev/continue](https://github.com/continuedev/continue) のフォーク
（**Continue非公式日本語版** / publisher: Schwarzemona）です。

Upstream is licensed under the Apache License 2.0; this document is the notice
required by section 4(b) of that license ("You must cause any modified files to
carry prominent notices stating that You changed the files").

上流ライセンスは Apache License 2.0 で、本ファイルは第4条(b) が要求する「変更した旨の通知」に
該当します。あわせて、コメントを記述できるソースファイルの先頭に1行の通知マーカーを挿入しています。

## 通知マーカー

```text
// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
```

- 通知マーカーは**上流に対して変更したファイル**へ付与します。フォークが新規作成したファイルには上流に対応する
  ファイルが存在しないため、マーカーを付けず、下記の一覧による通知のみとします。
- `.css` ファイルでは `/* ... */` 形式で同じ文言を付与しています。
- shebang（`#!`）があるファイルでは shebang 行の直後に挿入しています。
- 第三者コード（`core/vendor/**`）とビルド生成物にはマーカーを付与せず、下記の一覧で通知しています。
- JSON / TOML / Markdown / ロックファイル / スナップショット / バイナリは構文上の理由でマーカーを
  置けないため、一覧による通知で代替しています。

## 上流の基準コミット

差分の基準点は `git merge-base HEAD origin/main` で自動解決されます。本リポジトリは上流
continuedev/continue を `main` ブランチへミラーし、作業ブランチがそれをマージしているため、
その共通祖先が「本フォークが取り込んでいる最新の上流状態」になります。

特定のリビジョンを基準点にしたい場合は `--base=<ref>` で指定してください。

## 変更の大枠

一覧を読むにあたって、比重の大きい変更を先に記します。

- 日本語へのローカライズ（GUI・拡張機能・CLI）
- **上流の `docs/`（ドキュメントサイト）を削除**し、ドキュメントは上流サイトを参照する形
- **拡張機能は VS Code のみをサポート**し、JetBrains 側および上流専用の CI ワークフロー・リポジトリ内設定
  （`.continue/agents`、`.continue/checks`、`.continue/rules`、`.claude/skills` など）を削除
- テレメトリ機能の削除（使用状況データ収集の無効化）
- 推論（reasoning）設定の既定有効化とモデル別の変換
- Markdown レンダリング（インライン数式・GFM テーブル）の修正
- セッションタイトル生成の改善、自動要約・自動コンパクションの追加
- インデックス・検索用タスク固有埋め込みプレフィックスのサポート
- 独自ツールの追加、`run_terminal_command` の承認簡素化と PowerShell 7 化

## ベンダーコードへの変更

`core/vendor/**` は第三者コードであるためマーカーを付けていませんが、以下を変更しています
（変更点の所在は上記一覧に含まれます）。

```text
core/vendor/modules/@huggingface/transformers/src/backends/onnx-node.js
core/vendor/modules/@huggingface/transformers/src/utils/dtypes.js
core/vendor/package-lock.json
core/vendor/package.json
```

## 第三者帰属 / Third-party attribution

- Continue Dev, Inc.（上流プロジェクト）— Apache License 2.0。`LICENSE` を保持しています。
- Inter フォント — SIL Open Font License 1.1。`gui/public/fonts/Inter/LICENSE.txt` を保持しています。
- `@huggingface/transformers`（ベンダー）— Apache License 2.0。`core/vendor/modules/@huggingface/transformers/LICENSE` を保持しています。
- `@huggingface/tokenizers`（ベンダー）— Apache License 2.0。`core/vendor/modules/@huggingface/tokenizers/LICENSE` を保持しています。

## 再生成方法

上流をマージした後は、一覧とマーカーを再生成してください。一覧は下記の生成マーカーより下へ
書き出され、毎回置き換えられます。

```powershell
node scripts/fork-notice.mjs --dry-run      # 適用対象の確認
node scripts/fork-notice.mjs                # ソースファイルへのマーカー挿入（冪等）
node scripts/fork-notice.mjs --write-md     # 本ファイルの生成部を更新
node scripts/fork-notice.mjs --check        # CI での整合性チェック
node scripts/fork-notice.mjs --revert       # マーカーを全て除去（基準点変更時の再適用前）
node scripts/fork-notice.mjs --base=<ref>   # 基準点を変えて実行
```

<!-- fork-notice:generated -->

基準点: `5522c6f44ca0ac3528b37244818fbfa39b5af470`（`origin/main` との共通祖先）

この下は `node scripts/fork-notice.mjs --write-md` が生成します。手で編集しないでください。

## 変更したファイル

```text
.continueignore
.github/actions/build-vscode-extension/action.yml
.github/actions/run-vscode-e2e-test/action.yml
.github/actions/setup-component/action.yml
.github/actions/setup-packages/action.yml
.github/dependabot.yml
.github/ISSUE_TEMPLATE/bug_report.yml
.github/ISSUE_TEMPLATE/config.yml
.github/workflows/main.yaml
.gitignore
.node-version
.nvmrc
.prettierignore
.vscode/extensions.json
.vscode/launch.json
.vscode/tasks.json
CODE_OF_CONDUCT.md
CONTRIBUTING.md
core/autocomplete/CompletionProvider.ts
core/autocomplete/context/ImportDefinitionsService.ts
core/autocomplete/context/root-path-context/RootPathContextService.ts
core/autocomplete/context/root-path-context/test/testUtils.ts
core/autocomplete/context/static-context/StaticContextService.ts
core/autocomplete/context/static-context/tree-sitter-utils.ts
core/autocomplete/filtering/BracketMatchingService.ts
core/autocomplete/filtering/streamTransforms/filterCodeBlock.ts
core/autocomplete/filtering/streamTransforms/filterCodeBlock.vitest.ts
core/autocomplete/filtering/streamTransforms/lineStream.ts
core/autocomplete/filtering/streamTransforms/lineStream.vitest.ts
core/autocomplete/postprocessing/index.ts
core/autocomplete/templating/formatOpenedFilesContext.ts
core/autocomplete/templating/index.ts
core/autocomplete/templating/validation.ts
core/autocomplete/util/ast.ts
core/autocomplete/util/AutocompleteLoggingService.ts
core/config/ConfigHandler.ts
core/config/createNewAssistantFile.ts
core/config/load.ts
core/config/loadContextProviders.ts
core/config/loadContextProviders.vitest.ts
core/config/markdown/loadMarkdownRules.ts
core/config/migrateSharedConfig.ts
core/config/onboarding.ts
core/config/profile/doLoadConfig.ts
core/config/profile/doLoadConfig.vitest.ts
core/config/profile/LocalProfileLoader.ts
core/config/profile/LocalProfileLoader.vitest.ts
core/config/sharedConfig.ts
core/config/types.ts
core/config/validation.ts
core/config/workspace/workspaceBlocks.ts
core/config/yaml/loadYaml.ts
core/config/yaml/LocalPlatformClient.ts
core/config/yaml/LocalPlatformClient.vitest.ts
core/config/yaml/models.ts
core/config/yaml/yamlToContinueConfig.ts
core/context/mcp/json/loadJsonMcpConfigs.ts
core/context/mcp/MCPConnection.ts
core/context/mcp/MCPConnection.vitest.ts
core/context/providers/ClipboardContextProvider.ts
core/context/providers/CodebaseContextProvider.ts
core/context/providers/CodeContextProvider.ts
core/context/providers/CurrentFileContextProvider.ts
core/context/providers/DatabaseContextProvider.ts
core/context/providers/DebugLocalsProvider.ts
core/context/providers/DiffContextProvider.ts
core/context/providers/DiscordContextProvider.ts
core/context/providers/DocsContextProvider.ts
core/context/providers/FileContextProvider.ts
core/context/providers/FileTreeContextProvider.ts
core/context/providers/FolderContextProvider.ts
core/context/providers/GitCommitContextProvider.ts
core/context/providers/GitHubIssuesContextProvider.ts
core/context/providers/GitLabMergeRequestContextProvider.ts
core/context/providers/GoogleContextProvider.ts
core/context/providers/GreptileContextProvider.ts
core/context/providers/HttpContextProvider.ts
core/context/providers/JiraIssuesContextProvider/index.ts
core/context/providers/MCPContextProvider.ts
core/context/providers/OpenFilesContextProvider.ts
core/context/providers/OSContextProvider.ts
core/context/providers/PostgresContextProvider.ts
core/context/providers/ProblemsContextProvider.ts
core/context/providers/RepoMapContextProvider.ts
core/context/providers/RulesContextProvider.ts
core/context/providers/SearchContextProvider.ts
core/context/providers/TerminalContextProvider.ts
core/context/providers/URLContextProvider.ts
core/context/providers/WebContextProvider.ts
core/context/retrieval/pipelines/NoRerankerRetrievalPipeline.ts
core/context/retrieval/pipelines/RerankerRetrievalPipeline.ts
core/context/retrieval/repoMapRequest.ts
core/context/retrieval/retrieval.ts
core/continueServer/stubs/client.ts
core/core.ts
core/diff/myers.ts
core/diff/streamDiff.vitest.ts
core/diff/util.ts
core/edit/lazy/deterministic.ts
core/edit/lazy/findInAst.ts
core/edit/lazy/replace.ts
core/edit/lazy/streamLazyApply.ts
core/edit/searchAndReplace/findAndReplaceUtils.ts
core/edit/searchAndReplace/multiEditValidation.ts
core/edit/searchAndReplace/performReplace.ts
core/edit/searchAndReplace/validateArgs.ts
core/edit/streamDiffLines.ts
core/index.d.ts
core/indexing/chunk/code.ts
core/indexing/CodebaseIndexer.ts
core/indexing/CodeSnippetsIndex.ts
core/indexing/docs/article.ts
core/indexing/docs/crawlers/CheerioCrawler.ts
core/indexing/docs/crawlers/ChromiumCrawler.ts
core/indexing/docs/crawlers/DocsCrawler.ts
core/indexing/docs/DocsService.ts
core/indexing/LanceDbIndex.test.skip.ts
core/indexing/LanceDbIndex.ts
core/indexing/refreshIndex.ts
core/indexing/test/indexing.ts
core/indexing/walkDir.ts
core/llm/asyncEncoder.ts
core/llm/autodetect.ts
core/llm/autodetect.vitest.ts
core/llm/countTokens.ts
core/llm/defaultSystemMessages.ts
core/llm/fetchModels.ts
core/llm/index.ts
core/llm/llms/Anthropic.ts
core/llm/llms/Anthropic.vitest.ts
core/llm/llms/gemini-types.ts
core/llm/llms/Gemini.ts
core/llm/llms/index.ts
core/llm/llms/LlamaCpp.ts
core/llm/llms/llmTestHarness.ts
core/llm/llms/Mock.ts
core/llm/llms/OpenAI.ts
core/llm/llms/OpenAI.vitest.ts
core/llm/logFormatter.ts
core/llm/openaiTypeConverters.ts
core/llm/rules/getSystemMessageWithRules.ts
core/llm/rules/rules-utils.ts
core/llm/templates/chat.ts
core/llm/templates/edit/gpt.ts
core/llm/toolSupport.ts
core/nextEdit/context/aggregateEdits.ts
core/nextEdit/context/processNextEditData.ts
core/nextEdit/diff/diff.ts
core/nextEdit/DocumentHistoryTracker.ts
core/nextEdit/DocumentHistoryTracker.vitest.ts
core/nextEdit/NextEditEditableRegionCalculator.ts
core/nextEdit/NextEditLoggingService.ts
core/nextEdit/NextEditProvider.ts
core/nextEdit/providers/BaseNextEditProvider.ts
core/nextEdit/README.md
core/package-lock.json
core/package.json
core/promptFiles/getPromptFiles.ts
core/promptFiles/initPrompt.ts
core/protocol/core.ts
core/protocol/ide.ts
core/protocol/ideWebview.ts
core/protocol/messenger/index.ts
core/protocol/messenger/messageIde.ts
core/protocol/messenger/reverseMessageIde.ts
core/protocol/passThrough.ts
core/protocol/util.ts
core/protocol/webview.ts
core/tools/builtIn.ts
core/tools/callTool.ts
core/tools/constants.ts
core/tools/definitions/codebaseTool.ts
core/tools/definitions/createNewFile.ts
core/tools/definitions/createRuleBlock.ts
core/tools/definitions/editFile.ts
core/tools/definitions/fetchUrlContent.ts
core/tools/definitions/globSearch.ts
core/tools/definitions/grepSearch.ts
core/tools/definitions/index.ts
core/tools/definitions/ls.ts
core/tools/definitions/multiEdit.ts
core/tools/definitions/readCurrentlyOpenFile.ts
core/tools/definitions/readFile.ts
core/tools/definitions/readFileRange.ts
core/tools/definitions/readSkill.ts
core/tools/definitions/requestRule.ts
core/tools/definitions/runTerminalCommand.ts
core/tools/definitions/searchWeb.ts
core/tools/definitions/singleFindAndReplace.ts
core/tools/definitions/viewDiff.ts
core/tools/definitions/viewRepoMap.ts
core/tools/definitions/viewSubdirectory.ts
core/tools/implementations/codebaseTool.ts
core/tools/implementations/createNewFile.ts
core/tools/implementations/createRuleBlock.ts
core/tools/implementations/fetchUrlContent.ts
core/tools/implementations/fetchUrlContent.vitest.ts
core/tools/implementations/globSearch.ts
core/tools/implementations/grepSearch.ts
core/tools/implementations/lsTool.ts
core/tools/implementations/lsTool.vitest.ts
core/tools/implementations/readCurrentlyOpenFile.ts
core/tools/implementations/readFile.ts
core/tools/implementations/readFileLimit.ts
core/tools/implementations/readFileRange.integration.vitest.ts
core/tools/implementations/readFileRange.ts
core/tools/implementations/readSkill.ts
core/tools/implementations/requestRule.ts
core/tools/implementations/resolveWorkingDirectory.vitest.ts
core/tools/implementations/runTerminalCommand.timeout.vitest.ts
core/tools/implementations/runTerminalCommand.ts
core/tools/implementations/runTerminalCommand.vitest.ts
core/tools/implementations/searchWeb.ts
core/tools/implementations/searchWeb.vitest.ts
core/tools/implementations/viewDiff.ts
core/tools/implementations/viewDiff.vitest.ts
core/tools/implementations/viewRepoMap.ts
core/tools/implementations/viewSubdirectory.ts
core/tools/implementations/viewSubdirectory.vitest.ts
core/tools/index.ts
core/tools/searchWebGating.vitest.ts
core/tools/systemMessageTools/toolCodeblocks/detectToolCallStart.vitest.ts
core/tools/systemMessageTools/toolCodeblocks/index.ts
core/tools/systemMessageTools/toolCodeblocks/interceptSystemToolCalls.vitest.ts
core/tsconfig.json
core/tsconfig.npm.json
core/util/chatDescriber.ts
core/util/conversationCompaction.ts
core/util/filesystem.ts
core/util/GlobalContext.ts
core/util/grepSearch.ts
core/util/grepSearch.vitest.ts
core/util/index.ts
core/util/paths.ts
core/util/processTerminalStates.ts
core/util/regexValidator.ts
core/util/sanitization.vitest.ts
core/util/treeSitter.ts
core/util/tts.ts
core/util/uri.ts
core/vendor/modules/@xenova/transformers/src/utils/image.js
core/vendor/modules/@xenova/transformers/src/utils/tensor.js
core/vendor/modules/@xenova/transformers/types/pipelines.d.ts
core/vendor/modules/@xenova/transformers/types/utils/tensor.d.ts
core/vendor/package-lock.json
core/vendor/package.json
core/vitest.config.ts
extensions/vscode/.continueignore
extensions/vscode/.vscodeignore
extensions/vscode/config_schema.json
extensions/vscode/continue_tutorial.py
extensions/vscode/CONTRIBUTING.md
extensions/vscode/e2e/actions/Autocomplete.actions.ts
extensions/vscode/e2e/actions/Edit.actions.ts
extensions/vscode/e2e/actions/Global.actions.ts
extensions/vscode/e2e/actions/GUI.actions.ts
extensions/vscode/e2e/actions/KeyboardShortcuts.actions.ts
extensions/vscode/e2e/actions/NextEdit.actions.ts
extensions/vscode/e2e/constants.ts
extensions/vscode/e2e/get-latest-vsix.sh
extensions/vscode/e2e/selectors/GUI.selectors.ts
extensions/vscode/e2e/tests/Autocomplete.test.ts
extensions/vscode/e2e/tests/Edit.test.ts
extensions/vscode/e2e/tests/GUI.test.ts
extensions/vscode/e2e/tests/KeyboardShortcuts.test.ts
extensions/vscode/e2e/tests/PromptFile.test.ts
extensions/vscode/e2e/TestUtils.ts
extensions/vscode/media/icon.png
extensions/vscode/media/sidebar-icon.png
extensions/vscode/package-lock.json
extensions/vscode/package.json
extensions/vscode/README.md
extensions/vscode/scripts/generate-copy-config.js
extensions/vscode/scripts/package.js
extensions/vscode/scripts/prepackage-cross-platform.js
extensions/vscode/scripts/prepackage.js
extensions/vscode/scripts/utils.js
extensions/vscode/src/activation/activate.ts
extensions/vscode/src/activation/InlineTipManager.ts
extensions/vscode/src/activation/JumpManager.ts
extensions/vscode/src/activation/JumpManager.vitest.ts
extensions/vscode/src/activation/languageClient.ts
extensions/vscode/src/activation/NextEditWindowManager.ts
extensions/vscode/src/activation/NextEditWindowManager.vitest.ts
extensions/vscode/src/activation/SelectionChangeManager.vitest.ts
extensions/vscode/src/apply/ApplyManager.ts
extensions/vscode/src/autocomplete/__tests__/ContinueCompletionProvider.vitest.ts
extensions/vscode/src/autocomplete/completionProvider.ts
extensions/vscode/src/autocomplete/GhostTextAcceptanceTracker.vitest.ts
extensions/vscode/src/autocomplete/lsp.ts
extensions/vscode/src/autocomplete/RecentlyVisitedRangesService.ts
extensions/vscode/src/autocomplete/statusBar.ts
extensions/vscode/src/commands.ts
extensions/vscode/src/ContinueConsoleWebviewViewProvider.ts
extensions/vscode/src/ContinueGUIWebviewViewProvider.ts
extensions/vscode/src/debug/debug.ts
extensions/vscode/src/diff/processDiff.ts
extensions/vscode/src/diff/vertical/handler.ts
extensions/vscode/src/diff/vertical/manager.ts
extensions/vscode/src/extension.ts
extensions/vscode/src/extension/VsCodeExtension.ts
extensions/vscode/src/extension/VsCodeMessenger.ts
extensions/vscode/src/lang-server/codeLens/providers/ConfigJsonConverterCodeLensProvider.ts
extensions/vscode/src/lang-server/codeLens/providers/DownloadYamlExtensionCodeLensProvider.ts
extensions/vscode/src/lang-server/codeLens/providers/SuggestionsCodeLensProvider.ts
extensions/vscode/src/lang-server/codeLens/providers/VerticalPerLineCodeLensProvider.ts
extensions/vscode/src/quickEdit/AddCurrentSelection.ts
extensions/vscode/src/quickEdit/ContextProvidersQuickPick.ts
extensions/vscode/src/quickEdit/HistoryQuickPick.ts
extensions/vscode/src/quickEdit/QuickEditQuickPick.ts
extensions/vscode/src/stubs/SecretStorage.ts
extensions/vscode/src/terminal/terminalEmulator.ts
extensions/vscode/src/util/addCode.ts
extensions/vscode/src/util/battery.ts
extensions/vscode/src/util/expandSnippet.ts
extensions/vscode/src/util/FileSearch.ts
extensions/vscode/src/util/ideUtils.ts
extensions/vscode/src/util/util.ts
extensions/vscode/src/util/vscode.ts
extensions/vscode/src/VsCodeIde.ts
extensions/vscode/src/webviewProtocol.ts
extensions/vscode/tsconfig.e2e.json
extensions/vscode/tsconfig.json
extensions/vscode/vitest.config.ts
extensions/vscode/vsc-extension-quickstart.md
gui/package-lock.json
gui/package.json
gui/postcss.config.cjs
gui/README.md
gui/src/App.tsx
gui/src/components/AcceptRejectDiffButtons.tsx
gui/src/components/AssistantAndOrgListbox/AssistantIcon.tsx
gui/src/components/AssistantAndOrgListbox/AssistantOption.tsx
gui/src/components/AssistantAndOrgListbox/AssistantOptions.tsx
gui/src/components/AssistantAndOrgListbox/index.tsx
gui/src/components/AssistantAndOrgListbox/SelectedAssistantButton.tsx
gui/src/components/AssistantAndOrgListbox/shared.tsx
gui/src/components/BackgroundMode/AgentsList.tsx
gui/src/components/BackgroundMode/BackgroundModeView.tsx
gui/src/components/config/FatalErrorNotice.tsx
gui/src/components/console/Details.tsx
gui/src/components/console/End.tsx
gui/src/components/console/Expander.tsx
gui/src/components/console/Layout.tsx
gui/src/components/console/List.tsx
gui/src/components/console/ListItem.tsx
gui/src/components/console/Message.tsx
gui/src/components/console/Start.tsx
gui/src/components/console/StatusIcon.tsx
gui/src/components/console/TotalUsage.tsx
gui/src/components/ConversationStarters/ConversationStarterCard.tsx
gui/src/components/ConversationStarters/ConversationStarterCards.tsx
gui/src/components/DeprecationBanner.tsx
gui/src/components/dialogs/AddDocsDialog.tsx
gui/src/components/dialogs/AddRuleDialog.tsx
gui/src/components/dialogs/ConfirmationDialog.test.tsx
gui/src/components/dialogs/ConfirmationDialog.tsx
gui/src/components/dialogs/FeedbackDialog.tsx
gui/src/components/dialogs/index.tsx
gui/src/components/DropdownButton.tsx
gui/src/components/find/FindWidget.tsx
gui/src/components/find/findWidgetSearch.ts
gui/src/components/find/useElementSize.ts
gui/src/components/gui/Alert.tsx
gui/src/components/gui/CopyIconButton.tsx
gui/src/components/gui/HeaderButtonWithToolTip.tsx
gui/src/components/gui/Switch.tsx
gui/src/components/gui/TimelineItem.tsx
gui/src/components/gui/Tooltip.tsx
gui/src/components/History/HistoryTableRow.tsx
gui/src/components/History/index.tsx
gui/src/components/History/util.ts
gui/src/components/indexing/ChatIndexingPeeks.tsx
gui/src/components/Layout.tsx
gui/src/components/mainInput/AtMentionDropdown/index.tsx
gui/src/components/mainInput/belowMainInput/ContextItemsPeek.tsx
gui/src/components/mainInput/belowMainInput/NewSessionButton.tsx
gui/src/components/mainInput/belowMainInput/RulesPeek.tsx
gui/src/components/mainInput/belowMainInput/ThinkingBlockPeek.tsx
gui/src/components/mainInput/ContextStatus.tsx
gui/src/components/mainInput/ContinueInputBox.tsx
gui/src/components/mainInput/InlineErrorMessage.tsx
gui/src/components/mainInput/InputToolbar.tsx
gui/src/components/mainInput/Lump/index.tsx
gui/src/components/mainInput/Lump/LumpToolbar/BlockSettingsTopToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/EditOutcomeToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/EditToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/GeneratingIndicator.tsx
gui/src/components/mainInput/Lump/LumpToolbar/IsApplyingToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/LumpToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/PendingApplyStatesToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/PendingToolCallToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/StreamingToolbar.tsx
gui/src/components/mainInput/Lump/LumpToolbar/TtsActiveToolbar.tsx
gui/src/components/mainInput/TipTapEditor/components/DragOverlay.tsx
gui/src/components/mainInput/TipTapEditor/components/ExpandableToolbarPreview.tsx
gui/src/components/mainInput/TipTapEditor/extensions/CodeBlock/CodeBlockPreview.test.tsx
gui/src/components/mainInput/TipTapEditor/extensions/Prompt/PromptBlockPreview.tsx
gui/src/components/mainInput/TipTapEditor/TipTapEditor.tsx
gui/src/components/mainInput/TipTapEditor/useMainEditorWebviewListeners.ts
gui/src/components/mainInput/TipTapEditor/utils/editorConfig.ts
gui/src/components/mainInput/TipTapEditor/utils/getSuggestion.ts
gui/src/components/mainInput/TipTapEditor/utils/imageUtils.ts
gui/src/components/mainInput/TipTapEditor/utils/keyHandlers.ts
gui/src/components/mainInput/TipTapEditor/utils/resolveEditorContent.ts
gui/src/components/mainInput/types.d.ts
gui/src/components/mainInput/util/handleMetaKeyIssues.ts
gui/src/components/modelSelection/ModelCard.tsx
gui/src/components/modelSelection/ModelSelect.tsx
gui/src/components/modelSelection/ModelSelectionListbox.tsx
gui/src/components/modelSelection/utils.ts
gui/src/components/ModeSelect/ModeSelect.tsx
gui/src/components/OnboardingCard/components/OnboardingCardLanding.tsx
gui/src/components/OnboardingCard/components/OnboardingCardTabs.tsx
gui/src/components/OnboardingCard/components/OnboardingLocalTab.tsx
gui/src/components/OnboardingCard/components/OnboardingProvidersTab.tsx
gui/src/components/OnboardingCard/hooks/useOnboardingCard.ts
gui/src/components/OnboardingCard/utils.ts
gui/src/components/ReusableCard.tsx
gui/src/components/StepContainer/ConversationSummary.tsx
gui/src/components/StepContainer/ResponseActions.tsx
gui/src/components/StepContainer/StepContainer.tsx
gui/src/components/StyledMarkdownPreview/index.tsx
gui/src/components/StyledMarkdownPreview/MermaidBlock.tsx
gui/src/components/StyledMarkdownPreview/rehypeHighlightPlugin.ts
gui/src/components/StyledMarkdownPreview/SecureImageComponent.test.tsx
gui/src/components/StyledMarkdownPreview/SecureImageComponent.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/ApplyActions.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/CollapsibleContainer.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/CopyButton.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/CreateFileButton.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/FileInfo.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/index.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/InsertButton.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/RunInTerminalButton.tsx
gui/src/components/StyledMarkdownPreview/StepContainerPreToolbar/ToolbarButtonWithTooltip.tsx
gui/src/components/StyledMarkdownPreview/SymbolLink.tsx
gui/src/components/StyledMarkdownPreview/utils/patchNestedMarkdown.ts
gui/src/components/StyledMarkdownPreview/utils/remarkTables.tsx
gui/src/components/TabBar/TabBar.tsx
gui/src/components/ToggleDiv.tsx
gui/src/components/ui/Button.tsx
gui/src/components/ui/Card.tsx
gui/src/components/ui/EmptyState.tsx
gui/src/components/ui/Listbox.tsx
gui/src/components/ui/TabButton.tsx
gui/src/components/ui/TabGroup.tsx
gui/src/components/ui/Toggle.tsx
gui/src/components/UnifiedTerminal/UnifiedTerminal.test.tsx
gui/src/components/UnifiedTerminal/UnifiedTerminal.tsx
gui/src/context/Auth.tsx
gui/src/context/IdeMessenger.tsx
gui/src/context/LocalStorage.tsx
gui/src/context/MockIdeMessenger.ts
gui/src/context/SubmenuContextProviders.tsx
gui/src/forms/AddModelForm.tsx
gui/src/hooks/ParallelListeners.tsx
gui/src/hooks/useArrayState.ts
gui/src/hooks/useCopy.tsx
gui/src/hooks/useIdeMessengerRequest.ts
gui/src/hooks/useInputHistory.ts
gui/src/hooks/useLLMLog.ts
gui/src/hooks/useLLMSummary.ts
gui/src/hooks/useNavigationListener.tsx
gui/src/hooks/useTotalUsage.ts
gui/src/index.css
gui/src/indexConsole.css
gui/src/main.tsx
gui/src/pages/AddNewModel/configs/completionParamsInputs.ts
gui/src/pages/AddNewModel/configs/fetchProviderModels.ts
gui/src/pages/AddNewModel/configs/models.ts
gui/src/pages/AddNewModel/configs/providers.ts
gui/src/pages/config/components/ConfigHeader.tsx
gui/src/pages/config/components/ConfigItemSelect.tsx
gui/src/pages/config/components/ConfigRow.tsx
gui/src/pages/config/components/ConfigSection.tsx
gui/src/pages/config/components/ConfigSubsection.tsx
gui/src/pages/config/components/ModelRoleRow.tsx
gui/src/pages/config/components/ModelRoleSelector.tsx
gui/src/pages/config/components/ToolPoliciesGroup.tsx
gui/src/pages/config/components/ToolPolicyItem.tsx
gui/src/pages/config/components/UserSetting.tsx
gui/src/pages/config/configTabs.tsx
gui/src/pages/config/features/indexing/IndexingProgress.tsx
gui/src/pages/config/features/indexing/IndexingProgressErrorText.tsx
gui/src/pages/config/features/indexing/IndexingProgressIndicator.tsx
gui/src/pages/config/features/indexing/IndexingProgressSubtext.tsx
gui/src/pages/config/features/indexing/IndexingProgressTitleText.tsx
gui/src/pages/config/features/keyboard/KeyboardShortcuts.tsx
gui/src/pages/config/index.tsx
gui/src/pages/config/sections/ConfigsSection.tsx
gui/src/pages/config/sections/docs/DocsDetailsDialog.tsx
gui/src/pages/config/sections/docs/DocsIndexingPeeks.tsx
gui/src/pages/config/sections/docs/DocsIndexingStatus.tsx
gui/src/pages/config/sections/docs/DocsSection.tsx
gui/src/pages/config/sections/docs/IndexedPagesTooltip.tsx
gui/src/pages/config/sections/DocsSection.tsx
gui/src/pages/config/sections/HelpSection.tsx
gui/src/pages/config/sections/IndexingSettingsSection.tsx
gui/src/pages/config/sections/ModelsSection.tsx
gui/src/pages/config/sections/RulesSection.tsx
gui/src/pages/config/sections/ToolsSection.tsx
gui/src/pages/config/sections/UserSettingsSection.tsx
gui/src/pages/error.tsx
gui/src/pages/gui/chat-tests/Chat.test.tsx
gui/src/pages/gui/chat-tests/ParallelToolCallsActions.test.tsx
gui/src/pages/gui/chat-tests/ParallelToolCallsBasic.test.tsx
gui/src/pages/gui/chat-tests/ParallelToolCallsStreaming.test.tsx
gui/src/pages/gui/Chat.tsx
gui/src/pages/gui/index.tsx
gui/src/pages/gui/StreamError.tsx
gui/src/pages/gui/ToolCallDiv/FindAndReplace.test.tsx
gui/src/pages/gui/ToolCallDiv/FindAndReplace.tsx
gui/src/pages/gui/ToolCallDiv/GroupedToolCallHeader.tsx
gui/src/pages/gui/ToolCallDiv/index.tsx
gui/src/pages/gui/ToolCallDiv/IndicatorBar.tsx
gui/src/pages/gui/ToolCallDiv/MCPAppRenderer.tsx
gui/src/pages/gui/ToolCallDiv/RunTerminalCommand.test.tsx
gui/src/pages/gui/ToolCallDiv/RunTerminalCommand.tsx
gui/src/pages/gui/ToolCallDiv/SimpleToolCallUI.tsx
gui/src/pages/gui/ToolCallDiv/TerminalCollapsibleContainer.tsx
gui/src/pages/gui/ToolCallDiv/ToggleWithIcon.tsx
gui/src/pages/gui/ToolCallDiv/ToolCallArgs.tsx
gui/src/pages/gui/ToolCallDiv/ToolCallDisplay.tsx
gui/src/pages/gui/ToolCallDiv/ToolCallStatusMessage.tsx
gui/src/pages/gui/ToolCallDiv/ToolTruncateHistoryIcon.tsx
gui/src/pages/gui/ToolCallDiv/utils.tsx
gui/src/pages/gui/useAutoScroll.ts
gui/src/pages/history/index.tsx
gui/src/pages/stats.tsx
gui/src/redux/slices/sessionSlice.test.ts
gui/src/redux/slices/sessionSlice.ts
gui/src/redux/slices/uiSlice.ts
gui/src/redux/store.ts
gui/src/redux/thunks/callToolById.ts
gui/src/redux/thunks/cancelToolCall.ts
gui/src/redux/thunks/edit.ts
gui/src/redux/thunks/evaluateToolPolicies.ts
gui/src/redux/thunks/handleApplyStateUpdate.test.ts
gui/src/redux/thunks/handleApplyStateUpdate.ts
gui/src/redux/thunks/moveTerminalProcessToBackground.ts
gui/src/redux/thunks/preprocessToolCallArgs.ts
gui/src/redux/thunks/session.ts
gui/src/redux/thunks/streamNormalInput.ts
gui/src/redux/thunks/streamResponse_errorHandling.test.ts
gui/src/redux/thunks/streamResponse_toolCalls.test.ts
gui/src/redux/thunks/streamResponse.test.ts
gui/src/redux/util/constructMessages.test.ts
gui/src/redux/util/constructMessages.ts
gui/src/redux/util/index.test.ts
gui/src/redux/util/index.ts
gui/src/styles/theme.ts
gui/src/styles/ThemePage.tsx
gui/src/styles/utils.ts
gui/src/util/compactConversation.ts
gui/src/util/errorAnalysis.test.ts
gui/src/util/errorAnalysis.ts
gui/src/util/index.ts
gui/src/util/localStorage.ts
gui/src/util/navigation.ts
gui/src/util/test/render.tsx
gui/src/util/test/setupTests.ts
gui/src/util/toolCallState.test.ts
gui/tailwind.config.cjs
gui/tsconfig.json
gui/tsconfig.node.json
gui/vite.config.ts
package-lock.json
package.json
packages/config-types/package-lock.json
packages/config-types/package.json
packages/config-types/src/index.ts
packages/config-types/tsconfig.json
packages/config-yaml/package-lock.json
packages/config-yaml/package.json
packages/config-yaml/src/browser.ts
packages/config-yaml/src/interfaces/SecretResult.ts
packages/config-yaml/src/load/getBlockType.ts
packages/config-yaml/src/load/merge.ts
packages/config-yaml/src/load/typeGuards.ts
packages/config-yaml/src/load/unroll.ts
packages/config-yaml/src/markdown/markdownToRule.ts
packages/config-yaml/src/schemas/index.ts
packages/config-yaml/src/schemas/mcp/index.ts
packages/config-yaml/src/schemas/models.ts
packages/config-yaml/src/schemas/policy.ts
packages/config-yaml/src/scripts/generateJsonSchema.ts
packages/config-yaml/tsconfig.json
packages/continue-sdk/package-lock.json
packages/continue-sdk/package.json
packages/continue-sdk/README.md
packages/continue-sdk/typescript/package-lock.json
packages/continue-sdk/typescript/package.json
packages/continue-sdk/typescript/tsconfig.json
packages/fetch/package-lock.json
packages/fetch/package.json
packages/fetch/tsconfig.json
packages/fetch/vitest.config.ts
packages/llm-info/package-lock.json
packages/llm-info/package.json
packages/llm-info/README.md
packages/llm-info/src/types.ts
packages/llm-info/tsconfig.json
packages/openai-adapters/package-lock.json
packages/openai-adapters/package.json
packages/openai-adapters/README.md
packages/openai-adapters/src/apis/Anthropic.ts
packages/openai-adapters/src/apis/AnthropicCachingStrategies.ts
packages/openai-adapters/src/apis/base.ts
packages/openai-adapters/src/apis/Gemini.test.ts
packages/openai-adapters/src/apis/Gemini.ts
packages/openai-adapters/src/apis/OpenAI.ts
packages/openai-adapters/src/apis/openaiResponses.ts
packages/openai-adapters/src/index.ts
packages/openai-adapters/src/test/main.test.ts
packages/openai-adapters/src/test/openai-adapter.vitest.ts
packages/openai-adapters/src/types.ts
packages/openai-adapters/src/util/gemini-types.ts
packages/openai-adapters/tsconfig.json
packages/terminal-security/package-lock.json
packages/terminal-security/package.json
packages/terminal-security/src/evaluateTerminalCommandSecurity.ts
packages/terminal-security/src/types.ts
packages/terminal-security/test/terminalCommandSecurity.test.ts
packages/terminal-security/tsconfig.json
README.md
scripts/build-packages.js
scripts/install-dependencies.ps1
scripts/install-dependencies.sh
scripts/oneper
SECURITY.md
sync/Cargo.lock
```

## 追加したファイル

```text
.continue/prompts/migrate-styled-components-to-tailwind.md
.continue/prompts/stale-comments.md
.continue/prompts/update-llm-info.md
.continue/skills/bigger-picture-description/SKILL.md
.continue/skills/colors/SKILL.md
.continue/skills/docs-style/SKILL.md
.continue/skills/new-protocol-message/SKILL.md
.continue/skills/react-best-practices/SKILL.md
.continue/skills/test-coverage/SKILL.md
.continue/skills/typescript-coding/SKILL.md
.continue/skills/typescript-testing/SKILL.md
.continue/tools/schema_en_scan.py
.continue/tools/shift_jis.py
AGENTS.md
core/config/markdown/loadMarkdownRules.vitest.ts
core/context/providers/WebContextProvider.vitest.ts
core/eslint.config.js
core/llm/embedPrefixes.vitest.ts
core/llm/llms/LlamaCpp.vitest.ts
core/llm/reasoningEfforts.ts
core/llm/reasoningEfforts.vitest.ts
core/llm/streamChatLogging.vitest.ts
core/llm/templates/chat.vitest.ts
core/llm/toolSupport.vitest.ts
core/promptFiles/getPromptFiles.vitest.ts
core/tools/definitions/countLines.ts
core/tools/definitions/createDir.ts
core/tools/definitions/getErrors.ts
core/tools/definitions/gitBranch.ts
core/tools/definitions/gitCheckout.ts
core/tools/definitions/gitCommit.ts
core/tools/definitions/gitDiff.ts
core/tools/definitions/gitLog.ts
core/tools/definitions/gitPull.ts
core/tools/definitions/gitPush.ts
core/tools/definitions/gitShow.ts
core/tools/definitions/gitStatus.ts
core/tools/definitions/grepFile.ts
core/tools/definitions/moveFile.ts
core/tools/definitions/readFileTail.ts
core/tools/definitions/readGrepFile.ts
core/tools/definitions/removeFile.ts
core/tools/implementations/countLines.ts
core/tools/implementations/countLines.vitest.ts
core/tools/implementations/createDir.ts
core/tools/implementations/createDir.vitest.ts
core/tools/implementations/getErrors.ts
core/tools/implementations/getErrors.vitest.ts
core/tools/implementations/git.integration.vitest.ts
core/tools/implementations/git.ts
core/tools/implementations/git.vitest.ts
core/tools/implementations/gitBranch.ts
core/tools/implementations/gitBranch.vitest.ts
core/tools/implementations/gitCheckout.ts
core/tools/implementations/gitCheckout.vitest.ts
core/tools/implementations/gitCommit.ts
core/tools/implementations/gitCommit.vitest.ts
core/tools/implementations/gitDiff.ts
core/tools/implementations/gitDiff.vitest.ts
core/tools/implementations/gitLog.ts
core/tools/implementations/gitLog.vitest.ts
core/tools/implementations/gitPull.ts
core/tools/implementations/gitPull.vitest.ts
core/tools/implementations/gitPush.ts
core/tools/implementations/gitPush.vitest.ts
core/tools/implementations/gitShow.ts
core/tools/implementations/gitShow.vitest.ts
core/tools/implementations/gitStatus.ts
core/tools/implementations/gitStatus.vitest.ts
core/tools/implementations/gitTestMocks.ts
core/tools/implementations/globSearch.vitest.ts
core/tools/implementations/grepFile.ts
core/tools/implementations/grepFile.vitest.ts
core/tools/implementations/grepSearch.vitest.ts
core/tools/implementations/moveFile.ts
core/tools/implementations/moveFile.vitest.ts
core/tools/implementations/readFileContent.ts
core/tools/implementations/readFileLimit.vitest.ts
core/tools/implementations/readFileTail.ts
core/tools/implementations/readFileTail.vitest.ts
core/tools/implementations/readGrepFile.ts
core/tools/implementations/readGrepFile.vitest.ts
core/tools/implementations/removeFile.ts
core/tools/implementations/removeFile.vitest.ts
core/tools/implementations/resolveFileUri.ts
core/util/conversationCompaction.vitest.ts
extensions/vscode/eslint.config.mjs
extensions/vscode/manual-testing/README.md
extensions/vscode/NOTICE.txt
FORK_CHANGES.md
gui/eslint.config.js
gui/src/components/console/Start.test.tsx
gui/src/components/mainInput/InputToolbar/ReasoningEffortSelect.tsx
gui/src/components/StyledMarkdownPreview/markdownPipeline.test.tsx
gui/src/components/StyledMarkdownPreview/markdownPlugins.ts
gui/src/components/TabBar/TabBar.test.tsx
gui/src/components/ThinkingSpinner.tsx
gui/src/components/UnifiedTerminal/terminalStatus.ts
gui/src/pages/ChatConfigKeepAlive.tsx
gui/src/pages/gui/historySidebar.ts
gui/src/redux/thunks/autoCompaction.test.ts
gui/src/redux/thunks/saveCurrentSessionTitle.test.ts
gui/src/redux/thunks/streamNormalInput.test.ts
gui/src/util/clientTools/editToolQueue.test.ts
gui/src/util/clientTools/editToolQueue.ts
gui/src/util/compactionCutoff.test.ts
gui/src/util/compactionCutoff.ts
packages/config-yaml/vitest.config.ts
packages/continue-sdk/typescript/.gitignore
packages/continue-sdk/typescript/api/package-lock.json
packages/continue-sdk/typescript/scripts/postbuild.mjs
packages/continue-sdk/typescript/vitest.config.ts
scripts/fork-notice.mjs
```

## 削除したファイル（ディレクトリ単位に集約）

```text
./ (4)
.claude/skills/docs-style/
.continue/
.continue/agents/ (5)
.continue/checks/ (7)
.continue/prompts/ (4)
.continue/rules/ (24)
.github/ (2)
.github/actions/run-jetbrains-tests/
.github/ISSUE_TEMPLATE/
.github/workflows/ (32)
.idea/ (10)
.idea/codeStyles/ (2)
.idea/jsLinters/
.idea/modules/ (3)
.idea/runConfigurations/ (3)
.idea/scopes/
actions/
actions/general-review/
actions/general-review/scripts/ (2)
binary/ (11)
binary/.idea/
binary/pkgJson/darwin-arm64/
binary/pkgJson/darwin-x64/
binary/pkgJson/linux-arm64/
binary/pkgJson/linux-x64/
binary/pkgJson/win32-arm64/
binary/pkgJson/win32-x64/
binary/src/ (5)
binary/test/
binary/utils/ (3)
core/ (3)
core/continueServer/stubs/
core/data/ (2)
core/deploy/
core/indexing/docs/crawlers/
core/llm/
core/llm/llms/ (65)
core/llm/llms/test-utils/
core/llm/llms/test/
core/llm/templates/ (2)
core/llm/templates/edit/ (2)
core/nextEdit/context/
core/test/ (2)
core/util/ (4)
docs-site/ (8)
docs-site/app/ (4)
docs-site/app/[[...slug]]/
docs-site/app/components/ (2)
docs-site/components/docs/ (5)
docs-site/components/docs/mdx/ (12)
docs-site/components/ui/ (2)
docs-site/config/
docs-site/lib/ (4)
docs-site/public/
docs-site/public/images/
docs-site/scripts/ (2)
docs/ (15)
docs/autocomplete/
docs/chat/
docs/cli/ (5)
docs/customize/ (7)
docs/customize/deep-dives/ (12)
docs/customize/model-providers/ (2)
docs/customize/model-providers/assets/ (4)
docs/customize/model-providers/more/ (44)
docs/customize/model-providers/top-level/ (13)
docs/customize/model-roles/ (9)
docs/guides/ (25)
docs/ide-extensions/ (2)
docs/ide-extensions/agent/ (6)
docs/ide-extensions/autocomplete/ (6)
docs/ide-extensions/chat/ (5)
docs/ide-extensions/edit/ (5)
docs/ide-extensions/plan/ (2)
docs/images/ (133)
docs/images/assets/images/ (3)
docs/images/changelog/
docs/images/customize/assets/images/ (7)
docs/images/customize/images/ (7)
docs/images/customize/model-roles/assets/images/
docs/images/getting-started/assets/images/ (2)
docs/images/getting-started/images/ (2)
docs/images/guides/assets/images/ (2)
docs/images/guides/images/ (2)
docs/images/hub/ (18)
docs/images/hub/assets/images/ (3)
docs/images/hub/assistants/assets/images/ (4)
docs/images/hub/assistants/images/ (7)
docs/images/hub/blocks/assets/images/ (6)
docs/images/hub/blocks/images/ (22)
docs/images/hub/governance/assets/images/ (3)
docs/images/hub/governance/images/ (6)
docs/images/hub/images/ (4)
docs/images/hub/workflows/images/
docs/images/ide-extensions/agent/assets/images/ (2)
docs/images/ide-extensions/agent/images/ (2)
docs/images/ide-extensions/autocomplete/images/ (2)
docs/images/ide-extensions/edit/assets/images/
docs/images/ide-extensions/edit/images/
docs/images/images/ (2)
docs/logo/ (2)
docs/reference/ (6)
docs/snippets/ (3)
eval/
extensions/cli/ (22)
extensions/cli/.continue/agents/
extensions/cli/.github/
extensions/cli/.github/workflows/
extensions/cli/docs/ (2)
extensions/cli/media/
extensions/cli/scripts/ (2)
extensions/cli/spec/ (13)
extensions/cli/src/ (36)
extensions/cli/src/__mocks__/ (4)
extensions/cli/src/__mocks__/auth/ (2)
extensions/cli/src/__mocks__/commands/
extensions/cli/src/__mocks__/hooks/
extensions/cli/src/__mocks__/permissions/ (2)
extensions/cli/src/__mocks__/services/ (4)
extensions/cli/src/__mocks__/util/
extensions/cli/src/__tests__/
extensions/cli/src/auth/ (4)
extensions/cli/src/commands/ (15)
extensions/cli/src/commands/review/ (7)
extensions/cli/src/constants/
extensions/cli/src/e2e/ (18)
extensions/cli/src/environment/
extensions/cli/src/flags/ (4)
extensions/cli/src/hooks/ (7)
extensions/cli/src/integration/ (5)
extensions/cli/src/permissions/ (20)
extensions/cli/src/services/ (50)
extensions/cli/src/smoke-api/ (5)
extensions/cli/src/stream/ (15)
extensions/cli/src/subagent/ (3)
extensions/cli/src/telemetry/ (4)
extensions/cli/src/test-helpers/ (9)
extensions/cli/src/test-helpers/__tests__/ (2)
extensions/cli/src/tools/ (38)
extensions/cli/src/ui/ (45)
extensions/cli/src/ui/__mocks__/ (3)
extensions/cli/src/ui/__tests__/ (23)
extensions/cli/src/ui/__tests__/mocks/ (3)
extensions/cli/src/ui/components/ (20)
extensions/cli/src/ui/context/
extensions/cli/src/ui/context/__tests__/
extensions/cli/src/ui/hooks/ (21)
extensions/cli/src/ui/types/
extensions/cli/src/ui/utils/ (4)
extensions/cli/src/util/ (47)
extensions/cli/src/utils/ (3)
extensions/cli/stubs/
extensions/cli/test-fixtures/
extensions/intellij/ (11)
extensions/intellij/.run/ (11)
extensions/intellij/gradle/wrapper/ (2)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/ (2)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/actions/ (5)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/activities/ (2)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/auth/ (3)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/autocomplete/ (3)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/browser/ (3)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/constants/ (3)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/continue/ (12)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/continue/file/
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/continue/process/ (4)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/editor/ (10)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/error/
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/license/ (2)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/listeners/ (5)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/nextEdit/ (8)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/protocol/ (2)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/proxy/ (2)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/services/ (3)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/toolWindow/ (2)
extensions/intellij/src/main/kotlin/com/github/continuedev/continueintellijextension/utils/ (4)
extensions/intellij/src/main/resources/ (3)
extensions/intellij/src/main/resources/continue_code/
extensions/intellij/src/main/resources/icons/ (3)
extensions/intellij/src/main/resources/META-INF/ (4)
extensions/intellij/src/main/resources/webview/
extensions/intellij/src/test/kotlin/com/github/continuedev/continueintellijextension/
extensions/intellij/src/test/kotlin/com/github/continuedev/continueintellijextension/unit/ (6)
extensions/intellij/src/testIntegration/kotlin/com/github/continuedev/continueintellijextension/
extensions/intellij/src/testIntegration/kotlin/com/github/continuedev/continueintellijextension/test-continue/
extensions/intellij/testdata/rename/ (2)
extensions/vscode/ (3)
extensions/vscode/media/ (4)
extensions/vscode/src/extension/
extensions/vscode/src/util/
gui/ (2)
gui/src/components/ (2)
gui/src/components/OnboardingCard/components/ (3)
gui/src/components/svg/
gui/src/hooks/
gui/src/pages/gui/ToolCallDiv/
gui/src/util/ (2)
manual-testing-sandbox/ (20)
manual-testing-sandbox/calculator_test/ (2)
manual-testing-sandbox/nested-folder/ (3)
manual-testing-sandbox/next-edit/ (22)
media/ (3)
packages/config-yaml/
packages/config-yaml/src/schemas/data/ (2)
packages/config-yaml/src/schemas/data/autocomplete/ (3)
packages/config-yaml/src/schemas/data/chatFeedback/ (3)
packages/config-yaml/src/schemas/data/chatInteraction/ (2)
packages/config-yaml/src/schemas/data/editInteraction/ (2)
packages/config-yaml/src/schemas/data/editOutcome/ (2)
packages/config-yaml/src/schemas/data/nextEditOutcome/ (2)
packages/config-yaml/src/schemas/data/nextEditWithHistory/ (2)
packages/config-yaml/src/schemas/data/quickEdit/ (2)
packages/config-yaml/src/schemas/data/tokensGenerated/ (3)
packages/config-yaml/src/schemas/data/toolUsage/ (2)
packages/continue-sdk/
packages/continue-sdk/typescript/
packages/openai-adapters/
packages/openai-adapters/src/ (4)
packages/openai-adapters/src/apis/ (20)
packages/openai-adapters/src/test/ (5)
skills/
skills/cn-check/
```

## コメントを付与できない変更ファイル

JSON・Markdown・設定ファイルなどはこの一覧による通知で代替しています。

```text
.continue/prompts/migrate-styled-components-to-tailwind.md
.continue/prompts/stale-comments.md
.continue/prompts/update-llm-info.md
.continue/skills/bigger-picture-description/SKILL.md
.continue/skills/colors/SKILL.md
.continue/skills/docs-style/SKILL.md
.continue/skills/new-protocol-message/SKILL.md
.continue/skills/react-best-practices/SKILL.md
.continue/skills/test-coverage/SKILL.md
.continue/skills/typescript-coding/SKILL.md
.continue/skills/typescript-testing/SKILL.md
.continue/tools/schema_en_scan.py
.continue/tools/shift_jis.py
.continueignore
.github/actions/build-vscode-extension/action.yml
.github/actions/run-vscode-e2e-test/action.yml
.github/actions/setup-component/action.yml
.github/actions/setup-packages/action.yml
.github/dependabot.yml
.github/ISSUE_TEMPLATE/bug_report.yml
.github/ISSUE_TEMPLATE/config.yml
.github/workflows/main.yaml
.gitignore
.node-version
.nvmrc
.prettierignore
.vscode/extensions.json
.vscode/launch.json
.vscode/tasks.json
AGENTS.md
CODE_OF_CONDUCT.md
CONTRIBUTING.md
core/nextEdit/README.md
core/package-lock.json
core/package.json
core/tsconfig.json
core/tsconfig.npm.json
extensions/vscode/.continueignore
extensions/vscode/.vscodeignore
extensions/vscode/config_schema.json
extensions/vscode/continue_tutorial.py
extensions/vscode/CONTRIBUTING.md
extensions/vscode/e2e/get-latest-vsix.sh
extensions/vscode/manual-testing/config.yaml
extensions/vscode/manual-testing/README.md
extensions/vscode/media/icon.png
extensions/vscode/media/sidebar-icon.png
extensions/vscode/NOTICE.txt
extensions/vscode/package-lock.json
extensions/vscode/package.json
extensions/vscode/README.md
extensions/vscode/tsconfig.e2e.json
extensions/vscode/tsconfig.json
extensions/vscode/vsc-extension-quickstart.md
FORK_CHANGES.md
gui/package-lock.json
gui/package.json
gui/README.md
gui/tsconfig.json
gui/tsconfig.node.json
package-lock.json
package.json
packages/config-types/package-lock.json
packages/config-types/package.json
packages/config-types/tsconfig.json
packages/config-yaml/package-lock.json
packages/config-yaml/package.json
packages/config-yaml/tsconfig.json
packages/continue-sdk/package-lock.json
packages/continue-sdk/package.json
packages/continue-sdk/README.md
packages/continue-sdk/typescript/.gitignore
packages/continue-sdk/typescript/api/package-lock.json
packages/continue-sdk/typescript/package-lock.json
packages/continue-sdk/typescript/package.json
packages/continue-sdk/typescript/tsconfig.json
packages/fetch/package-lock.json
packages/fetch/package.json
packages/fetch/tsconfig.json
packages/llm-info/package-lock.json
packages/llm-info/package.json
packages/llm-info/README.md
packages/llm-info/tsconfig.json
packages/openai-adapters/package-lock.json
packages/openai-adapters/package.json
packages/openai-adapters/README.md
packages/openai-adapters/tsconfig.json
packages/terminal-security/package-lock.json
packages/terminal-security/package.json
packages/terminal-security/tsconfig.json
README.md
scripts/install-dependencies.ps1
scripts/install-dependencies.sh
scripts/oneper
SECURITY.md
sync/Cargo.lock
```
