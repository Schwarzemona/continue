// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ChatMessage, DiffLine, IDE, ILLM } from "core";
import { streamDiffLines } from "core/edit/streamDiffLines";
import { pruneLinesFromBottom, pruneLinesFromTop } from "core/llm/countTokens";
import { getMarkdownLanguageTagForFile } from "core/util";
import * as URI from "uri-js";
import * as vscode from "vscode";

import { isFastApplyModel } from "../../apply/utils";
import type EditDecorationManager from "../../quickEdit/EditDecorationManager";
import type { VsCodeWebviewProtocol } from "../../webviewProtocol";

import { myersDiff } from "core/diff/myers";
import { ApplyAbortManager } from "core/edit/applyAbortManager";
import { getLastNPathParts } from "core/util/uri";
import type { VerticalDiffHandlerOptions } from "./handler";
import { VerticalDiffHandler } from "./handler";
import { getFirstChangedLine } from "./util";

export interface VerticalDiffCodeLens {
  start: number;
  numRed: number;
  numGreen: number;
}

export class VerticalDiffManager {
  public refreshCodeLens: () => void = () => {
    // no-op: 既定値。実際の更新処理は後続の初期化で差し替わる
  };

  private readonly fileUriToHandler = new Map<string, VerticalDiffHandler>();
  fileUriToCodeLens = new Map<string, VerticalDiffCodeLens[]>();

  private userChangeListener: vscode.Disposable | undefined;

  logDiffs: DiffLine[] | undefined;

  constructor(
    private readonly webviewProtocol: VsCodeWebviewProtocol,
    private readonly editDecorationManager: EditDecorationManager,
    private readonly ide: IDE,
  ) {
    this.userChangeListener = undefined;
  }

  createVerticalDiffHandler(
    fileUri: string,
    startLine: number,
    endLine: number,
    options: VerticalDiffHandlerOptions,
  ): VerticalDiffHandler | undefined {
    if (this.fileUriToHandler.has(fileUri)) {
      // Skip the status update: this is a handler swap, not a completion. The
      // premature "closed" here would release the serialized edit-tool lock
      // before the file is saved, advancing the agent turn too early.
      void this.fileUriToHandler.get(fileUri)?.clear(false, true);
      this.fileUriToHandler.delete(fileUri);
    }
    const editor = vscode.window.activeTextEditor;
    if (editor && URI.equal(editor.document.uri.toString(), fileUri)) {
      const handler = new VerticalDiffHandler(
        startLine,
        endLine,
        editor,
        this.fileUriToCodeLens,
        // 外側の引数 `fileUri` を shadow しないため、handlerFileUri と呼ぶ。
        (handlerFileUri, accept) => {
          void this.clearForfileUri(handlerFileUri, accept);
        },
        this.refreshCodeLens,
        options,
      );
      this.fileUriToHandler.set(fileUri, handler);
      return handler;
    }
    return undefined;
  }

  getHandlerForFile(fileUri: string) {
    return this.fileUriToHandler.get(fileUri);
  }

  getStreamIdForFile(fileUri: string): string | undefined {
    return this.fileUriToHandler.get(fileUri)?.streamId;
  }

  getToolCallIdForFile(fileUri: string): string | undefined {
    return this.fileUriToHandler.get(fileUri)?.toolCallId;
  }

  // Creates a listener for document changes by user.
  private enableDocumentChangeListener(): vscode.Disposable | undefined {
    if (this.userChangeListener) {
      //Only create one listener per file
      return;
    }

    this.userChangeListener = vscode.workspace.onDidChangeTextDocument(
      (event) => {
        // Check if there is an active handler for the affected file
        const fileUri = event.document.uri.toString();
        const handler = this.getHandlerForFile(fileUri);
        if (handler) {
          // If there is an active diff for that file, handle the document change
          this.handleDocumentChange(event, handler);
        }
      },
    );
  }

  // Listener for user doc changes is disabled during updates to the text document by continue
  public disableDocumentChangeListener() {
    if (this.userChangeListener) {
      this.userChangeListener.dispose();
      this.userChangeListener = undefined;
    }
  }

  private handleDocumentChange(
    event: vscode.TextDocumentChangeEvent,
    handler: VerticalDiffHandler,
  ) {
    // Loop through each change in the event
    event.contentChanges.forEach((change) => {
      // Calculate the number of lines added or removed
      const linesAdded = change.text.split("\n").length - 1;
      const linesDeleted = change.range.end.line - change.range.start.line;
      const lineDelta = linesAdded - linesDeleted;

      // Update the diff handler with the new line delta
      handler.updateLineDelta(
        event.document.uri.toString(),
        change.range.start.line,
        lineDelta,
      );
    });
  }

  async clearForfileUri(
    fileUri: string | undefined,
    accept: boolean,
    skipStatusUpdate?: boolean,
  ) {
    if (fileUri === undefined || fileUri === "") {
      const activeEditor = vscode.window.activeTextEditor;
      if (!activeEditor) {
        return;
      }
      fileUri = activeEditor.document.uri.toString();
    }

    const handler = this.fileUriToHandler.get(fileUri);
    if (handler) {
      await handler.clear(accept, skipStatusUpdate);
      this.fileUriToHandler.delete(fileUri);
    }

    this.disableDocumentChangeListener();

    void vscode.commands.executeCommand(
      "setContext",
      "continue.diffVisible",
      false,
    );

    void this.webviewProtocol.request(
      "focusContinueInputWithoutClear",
      undefined,
    );
  }

  async acceptRejectVerticalDiffBlock(
    accept: boolean,
    fileUri?: string,
    index?: number,
  ) {
    if (fileUri === undefined || fileUri === "") {
      const activeEditor = vscode.window.activeTextEditor;
      if (!activeEditor) {
        return;
      }
      fileUri = activeEditor.document.uri.toString();
    }

    if (typeof index === "undefined") {
      index = 0;
    }

    const blocks = this.fileUriToCodeLens.get(fileUri);
    const block = blocks?.[index];
    if (!blocks || !block) {
      return;
    }

    const handler = this.getHandlerForFile(fileUri);
    if (!handler) {
      return;
    }

    // Disable listening to file changes while continue makes changes
    this.disableDocumentChangeListener();

    // CodeLens object removed from editorToVerticalDiffCodeLens here
    await handler.acceptRejectBlock(
      accept,
      block.start,
      block.numGreen,
      block.numRed,
    );

    if (blocks.length === 1) {
      await this.clearForfileUri(fileUri, true);
    } else {
      // Re-enable listener for user changes to file
      this.enableDocumentChangeListener();
    }

    this.refreshCodeLens();
  }

  async streamDiffLines(
    diffStream: AsyncGenerator<DiffLine>,
    instant: boolean,
    streamId: string,
    toolCallId?: string,
  ) {
    vscode.commands.executeCommand("setContext", "continue.diffVisible", true);

    // Get the current editor fileUri/range
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      throw new Error(
        "差分を適用できません: アクティブなエディターがありません",
      );
    }
    const fileUri = editor.document.uri.toString();

    // Check for existing handlers in the same file the new one will be created in
    const existingHandler = this.getHandlerForFile(fileUri);
    if (existingHandler) {
      // Skip status update so this handler swap does not emit a premature
      // "closed" that would release the edit-tool lock before saving.
      // Await the clear so the previous diff is fully reverted before the
      // range is measured and the new handler is created. (Previously the
      // clear was not awaited and a blind 200 ms sleep tried to cover it.)
      await existingHandler.clear(false, true);
    }

    // Measure the range only after any previous diff has been reverted, so
    // that it covers the actual current document.
    const startLine = 0;
    const endLine = editor.document.lineCount - 1;

    // Create new handler with determined start/end
    const diffHandler = this.createVerticalDiffHandler(
      fileUri,
      startLine,
      endLine,
      {
        instant,
        toolCallId,
        onStatusUpdate: (status, numDiffs, fileContent) =>
          void this.webviewProtocol.request("updateApplyState", {
            streamId,
            status,
            numDiffs,
            fileContent,
            filepath: fileUri,
            toolCallId,
          }),
        streamId,
      },
    );

    if (!diffHandler) {
      throw new Error(
        `差分ハンドラを作成できませんでした: 対象ファイル「${fileUri}」がアクティブなエディターではなくなりました`,
      );
    }

    // Unselect the range（editor.selection は VSCode API 上つねに存在する）
    editor.selection = new vscode.Selection(
      editor.selection.active,
      editor.selection.active,
    );

    vscode.commands.executeCommand(
      "setContext",
      "continue.streamingDiff",
      true,
    );

    try {
      this.logDiffs = await diffHandler.run(diffStream);

      // enable a listener for user edits to file while diff is open
      this.enableDocumentChangeListener();
    } catch (e) {
      this.disableDocumentChangeListener();
      let message = "Error streaming diffs";
      if (e instanceof Error) {
        message += `: ${e.message}`;
      }
      throw new Error(message, { cause: e });
    } finally {
      vscode.commands.executeCommand(
        "setContext",
        "continue.streamingDiff",
        false,
      );
    }
  }

  async instantApplyDiff(
    oldContent: string,
    newContent: string,
    streamId: string,
    toolCallId?: string,
  ) {
    vscode.commands.executeCommand("setContext", "continue.diffVisible", true);

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      throw new Error(
        "差分を適用できません: アクティブなエディターがありません",
      );
    }

    const fileUri = editor.document.uri.toString();

    const myersDiffs = myersDiff(oldContent, newContent);

    const diffHandler = this.createVerticalDiffHandler(
      fileUri,
      0,
      editor.document.lineCount - 1,
      {
        instant: true,
        toolCallId,
        onStatusUpdate: (status, numDiffs, fileContent) =>
          void this.webviewProtocol.request("updateApplyState", {
            streamId,
            status,
            numDiffs,
            fileContent,
            filepath: fileUri,
            toolCallId,
          }),
        streamId,
      },
    );

    if (!diffHandler) {
      throw new Error(
        `差分ハンドラを作成できませんでした: 対象ファイル「${fileUri}」がアクティブなエディターではなくなりました`,
      );
    }

    await diffHandler.reapplyWithMyersDiff(myersDiffs);

    const scrollToLine = getFirstChangedLine(myersDiffs, 0) ?? 0;
    const range = new vscode.Range(scrollToLine, 0, scrollToLine, 0);
    editor.revealRange(range, vscode.TextEditorRevealType.Default);

    this.enableDocumentChangeListener();

    await this.webviewProtocol.request("updateApplyState", {
      streamId,
      status: "done",
      numDiffs: this.fileUriToCodeLens.get(fileUri)?.length ?? 0,
      fileContent: editor.document.getText(),
      filepath: fileUri,
      toolCallId,
    });
  }

  async streamEdit({
    input,
    llm,
    streamId,
    quickEdit,
    range,
    newCode,
    toolCallId,
    isApply,
  }: {
    input: string;
    llm: ILLM;
    streamId?: string;
    quickEdit?: string;
    range?: vscode.Range;
    newCode?: string;
    toolCallId?: string;
    isApply: boolean;
  }): Promise<string | undefined> {
    void vscode.commands.executeCommand(
      "setContext",
      "continue.diffVisible",
      true,
    );

    const editor = vscode.window.activeTextEditor;

    if (!editor) {
      throw new Error(
        "編集を適用できません: アクティブなエディターがありません",
      );
    }

    const fileUri = editor.document.uri.toString();

    let startLine, endLine: number;

    if (range) {
      startLine = range.start.line;
      endLine = range.end.line;
    } else {
      startLine = editor.selection.start.line;
      endLine = editor.selection.end.line;
    }

    // Check for existing handlers in the same file the new one will be created in
    const existingHandler = this.getHandlerForFile(fileUri);

    if (existingHandler) {
      if (quickEdit !== undefined && quickEdit !== "") {
        // Previous diff was a quickEdit
        // Check if user has highlighted a range
        const rangeBool =
          startLine !== endLine ||
          editor.selection.start.character !== editor.selection.end.character;

        // Check if the range is different from the previous range
        const newRangeBool =
          startLine !== existingHandler.range.start.line ||
          endLine !== existingHandler.range.end.line;

        if (!rangeBool || !newRangeBool) {
          // User did not highlight a new range -> use start/end from the previous quickEdit
          startLine = existingHandler.range.start.line;
          endLine = existingHandler.range.end.line;
        }
      }

      // Clear the previous handler
      // This allows the user to edit above the changed area,
      // but extra delta was added for each line generated by Continue
      // Before adding this back, we need to distinguish between human and Continue
      // let effectiveLineDelta =
      //   existingHandler.getLineDeltaBeforeLine(startLine);
      // startLine += effectiveLineDelta;
      // endLine += effectiveLineDelta;

      // Skip status update: this is a handler swap, not a completion. The
      // premature "closed" would release the serialized edit-tool lock before
      // saving and advance the agent turn too early.
      // Awaiting the clear guarantees the document has settled before the new
      // handler is created; the old 150 ms sleep after this point was
      // redundant and only added latency.
      await existingHandler.clear(false, true);
    }

    // Create new handler with determined start/end
    const diffHandler = this.createVerticalDiffHandler(
      fileUri,
      startLine,
      endLine,
      {
        instant: isFastApplyModel(llm),
        input,
        toolCallId,
        onStatusUpdate: (status, numDiffs, fileContent) =>
          streamId !== undefined &&
          streamId !== "" &&
          void this.webviewProtocol.request("updateApplyState", {
            streamId,
            status,
            numDiffs,
            fileContent,
            filepath: fileUri,
            toolCallId,
          }),
        streamId,
      },
    );

    if (!diffHandler) {
      throw new Error(
        `差分ハンドラを作成できませんでした: 対象ファイル「${fileUri}」がアクティブなエディターではなくなりました`,
      );
    }

    let selectedRange = diffHandler.range;

    // Only if the selection is empty, use exact prefix/suffix instead of by line
    if (selectedRange.isEmpty) {
      selectedRange = new vscode.Range(
        editor.selection.start.with(undefined, 0),
        editor.selection.end.with(undefined, Number.MAX_SAFE_INTEGER),
      );
    }

    const rangeContent = editor.document.getText(selectedRange);
    const prefix = pruneLinesFromTop(
      editor.document.getText(
        new vscode.Range(new vscode.Position(0, 0), selectedRange.start),
      ),
      llm.contextLength / 4,
      llm.model,
    );
    const suffix = pruneLinesFromBottom(
      editor.document.getText(
        new vscode.Range(
          selectedRange.end,
          new vscode.Position(editor.document.lineCount, 0),
        ),
      ),
      llm.contextLength / 4,
      llm.model,
    );

    let overridePrompt: ChatMessage[] | undefined;
    const applyTemplate = llm.promptTemplates?.apply;
    if (isApply && applyTemplate !== undefined && applyTemplate !== "") {
      const filepath = getLastNPathParts(fileUri, 1);
      const rendered = llm.renderPromptTemplate(applyTemplate, [], {
        original_code: rangeContent,
        new_code: newCode ?? "",
        filepath,
      });
      overridePrompt =
        typeof rendered === "string"
          ? [{ role: "user", content: rendered }]
          : rendered;
    }

    // Unselect the range（editor.selection は VSCode API 上つねに存在する）
    editor.selection = new vscode.Selection(
      editor.selection.active,
      editor.selection.active,
    );

    void vscode.commands.executeCommand(
      "setContext",
      "continue.streamingDiff",
      true,
    );

    this.editDecorationManager.clear();

    const abortManager = ApplyAbortManager.getInstance();
    const abortController = abortManager.get(fileUri);

    try {
      const streamedLines: string[] = [];

      async function* recordedStream() {
        const stream = streamDiffLines(
          {
            highlighted: rangeContent,
            prefix,
            suffix,
            input,
            language: getMarkdownLanguageTagForFile(fileUri),
            type: isApply ? "apply" : "edit",
            newCode: newCode ?? "",
            includeRulesInSystemMessage: false,
            modelTitle: llm.title ?? llm.model,
          },
          llm,
          abortController,
          overridePrompt,
        );

        for await (const line of stream) {
          if (line.type === "new" || line.type === "same") {
            streamedLines.push(line.line);
          }
          yield line;
        }
      }

      this.logDiffs = await diffHandler.run(recordedStream());

      // enable a listener for user edits to file while diff is open
      this.enableDocumentChangeListener();

      if (abortController.signal.aborted) {
        void vscode.commands.executeCommand("continue.rejectDiff");
      }

      const fileAfterEdit = `${prefix}${streamedLines.join("\n")}${suffix}`;

      return fileAfterEdit;
    } catch (e) {
      this.disableDocumentChangeListener();
      let message = "Error streaming edit diffs";
      if (e instanceof Error) {
        message += `: ${e.message}`;
      }
      throw new Error(message, { cause: e });
    } finally {
      void vscode.commands.executeCommand(
        "setContext",
        "continue.streamingDiff",
        false,
      );
    }
  }
}
