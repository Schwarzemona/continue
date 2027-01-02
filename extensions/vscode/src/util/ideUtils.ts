// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { EXTENSION_NAME } from "core/util/constants";
import { findUriInDirs } from "core/util/uri";
import _ from "lodash";
import { exec } from "node:child_process";
import util from "node:util";
import * as URI from "uri-js";
import * as vscode from "vscode";

import { threadStopped } from "../debug/debug";
import { VsCodeExtension } from "../extension/VsCodeExtension";
import type { GitExtension, Repository } from "../otherExtensions/git";
import type { SuggestionRanges } from "../suggestions";
import {
  acceptSuggestionCommand,
  rejectSuggestionCommand,
  showSuggestion as showSuggestionInEditor,
} from "../suggestions";

import { getUniqueId, openEditorAndRevealRange } from "./vscode";

import type { Range, Thread } from "core";

const asyncExec = util.promisify(exec);

const NO_FS_PROVIDER_ERROR = "ENOPRO";
const UNSUPPORTED_SCHEMES = new Set<string>();

// DebugSession.customRequest は any を返すため、デバッグアダプタの
// 応答は unknown で受けて必要なフィールドだけを型付きで取り出す。
interface DebugSource {
  name?: string;
  path?: string;
  sourceReference?: number;
  // adapterData など、アダプタ固有のフィールドは source リクエストで
  // そのまま返す必要があるため保持する。
  [key: string]: unknown;
}

interface DebugSourceContainer {
  source?: DebugSource;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
}

interface DebugStackFrame extends DebugSourceContainer {
  id?: number;
}

interface DebugScope extends DebugSourceContainer {
  variablesReference?: number;
}

interface DebugVariable {
  name?: string;
  type?: string;
  value?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function parseDebugSource(value: unknown): DebugSource | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const source: DebugSource = { ...value };
  if (typeof value.name !== "string") {
    delete source.name;
  }
  if (typeof value.path !== "string") {
    delete source.path;
  }
  if (typeof value.sourceReference !== "number") {
    delete source.sourceReference;
  }
  return source;
}

function parseDebugSourceContainer(
  value: Record<string, unknown>,
): DebugSourceContainer {
  const container: DebugSourceContainer = {};
  const source = parseDebugSource(value.source);
  if (source !== undefined) {
    container.source = source;
  }
  const line = optionalNumber(value.line);
  if (line !== undefined) {
    container.line = line;
  }
  const column = optionalNumber(value.column);
  if (column !== undefined) {
    container.column = column;
  }
  const endLine = optionalNumber(value.endLine);
  if (endLine !== undefined) {
    container.endLine = endLine;
  }
  const endColumn = optionalNumber(value.endColumn);
  if (endColumn !== undefined) {
    container.endColumn = endColumn;
  }
  return container;
}

function parseDebugStackFrames(response: unknown): DebugStackFrame[] {
  if (!isRecord(response) || !Array.isArray(response.stackFrames)) {
    return [];
  }
  return response.stackFrames.flatMap((frame: unknown) =>
    isRecord(frame)
      ? [{ ...parseDebugSourceContainer(frame), id: optionalNumber(frame.id) }]
      : [],
  );
}

function parseDebugScopes(response: unknown): DebugScope[] {
  if (!isRecord(response) || !Array.isArray(response.scopes)) {
    return [];
  }
  return response.scopes.flatMap((scope: unknown) =>
    isRecord(scope)
      ? [
          {
            ...parseDebugSourceContainer(scope),
            variablesReference: optionalNumber(scope.variablesReference),
          },
        ]
      : [],
  );
}

export class VsCodeIdeUtils {
  visibleMessages = new Set<string>();

  async gotoDefinition(
    uri: vscode.Uri,
    position: vscode.Position,
  ): Promise<vscode.Location[]> {
    const locations: vscode.Location[] = await vscode.commands.executeCommand(
      "vscode.executeDefinitionProvider",
      uri,
      position,
    );
    return locations;
  }

  async documentSymbol(uri: vscode.Uri): Promise<vscode.DocumentSymbol[]> {
    return vscode.commands.executeCommand(
      "vscode.executeDocumentSymbolProvider",
      uri,
    );
  }

  async references(
    uri: vscode.Uri,
    position: vscode.Position,
  ): Promise<vscode.Location[]> {
    return vscode.commands.executeCommand(
      "vscode.executeReferenceProvider",
      uri,
      position,
    );
  }

  async foldingRanges(uri: vscode.Uri): Promise<vscode.FoldingRange[]> {
    return vscode.commands.executeCommand(
      "vscode.executeFoldingRangeProvider",
      uri,
    );
  }

  private _workspaceDirectories: vscode.Uri[] | undefined = undefined;
  getWorkspaceDirectories(): vscode.Uri[] {
    this._workspaceDirectories ??=
      vscode.workspace.workspaceFolders?.map((folder) => folder.uri) ?? [];

    return this._workspaceDirectories;
  }

  setWokspaceDirectories(dirs: vscode.Uri[] | undefined): void {
    this._workspaceDirectories = dirs;
  }

  getUniqueId() {
    return getUniqueId();
  }

  showSuggestion(uri: vscode.Uri, range: Range, suggestion: string) {
    void showSuggestionInEditor(
      uri,
      new vscode.Range(
        range.start.line,
        range.start.character,
        range.end.line,
        range.end.character,
      ),
      suggestion,
    ).catch((err) => {
      console.error(
        `showSuggestionでファイルを開けませんでした: ${uri.fsPath}`,
        err,
      );
    });
  }

  async openFile(uri: vscode.Uri, range?: vscode.Range) {
    // vscode has a builtin open/get open files
    return openEditorAndRevealRange(uri, range, vscode.ViewColumn.One, false);
  }

  async fileExists(uri: vscode.Uri): Promise<boolean> {
    try {
      return (await this.stat(uri)) !== null;
    } catch {
      return false;
    }
  }

  /**
   * Read the entire contents of a file from the given URI.
   * If there are unsaved changes in an open editor, returns those instead of the file on disk.
   *
   * @param uri - The URI of the file to read.
   * @param ignoreMissingProviders - Optional flag to ignore missing file system providers for unsupported schemes.
   *                                 Defaults to `true`.
   * @returns A promise that resolves to the file content as a `Uint8Array`, or `null` if the scheme is unsupported
   *          or the provider is missing and `ignoreMissingProviders` is `true`.
   *          If `ignoreMissingProviders` is `false`, it will throw an error for unsupported schemes or missing providers.
   * @throws Will rethrow any error that is not related to missing providers or unsupported schemes.
   */
  async readFile(
    uri: vscode.Uri,
    ignoreMissingProviders = true,
  ): Promise<Uint8Array | null> {
    // First check if there's an open document with this URI that might have unsaved changes.
    const openDocuments = vscode.workspace.textDocuments;
    for (const document of openDocuments) {
      if (document.uri.toString() === uri.toString()) {
        // Found an open document with this URI.
        // Return its current content (including any unsaved changes) as Uint8Array.
        const docText = document.getText();
        return Buffer.from(docText, "utf8");
      }
    }

    // If no open document found or if it's not dirty, fall back to reading from disk.
    return this.fsOperation(
      uri,
      async (u) => {
        return vscode.workspace.fs.readFile(u);
      },
      ignoreMissingProviders,
    );
  }

  /**
   * Retrieve metadata about a file from the given URI.
   *
   * @param uri - The URI of the file or directory to retrieve metadata about.
   * @param ignoreMissingProviders - Optional. If `true`, missing file system providers will be ignored. Defaults to `true`.
   * @returns A promise that resolves to a `vscode.FileStat` object containing the file metadata,
   *          or `null` if the scheme is unsupported or the provider is missing and `ignoreMissingProviders` is `true`.
   */
  async stat(
    uri: vscode.Uri,
    ignoreMissingProviders = true,
  ): Promise<vscode.FileStat | null> {
    return this.fsOperation(
      uri,
      async (_u) => {
        return vscode.workspace.fs.stat(uri);
      },
      ignoreMissingProviders,
    );
  }

  /**
   * Retrieve all entries of a directory from the given URI.
   *
   * @param uri - The URI of the directory to read.
   * @param ignoreMissingProviders - Optional. If `true`, missing file system providers will be ignored. Defaults to `true`.
   * @returns A promise that resolves to an array of tuples, where each tuple contains the name of a directory entry
   *          and its type (`vscode.FileType`), or `null` if the scheme is unsupported or the provider is missing and `ignoreMissingProviders` is `true`.
   */
  async readDirectory(
    uri: vscode.Uri,
    ignoreMissingProviders = true,
  ): Promise<[string, vscode.FileType][] | null> {
    return this.fsOperation(
      uri,
      async (_u) => {
        return vscode.workspace.fs.readDirectory(uri);
      },
      ignoreMissingProviders,
    );
  }

  /**
   * Performs a file system operation on the given URI using the provided delegate function.
   *
   * @template T The type of the result returned by the delegate function.
   * @param uri The URI on which the file system operation is to be performed.
   * @param delegate A function that performs the desired operation on the given URI.
   * @param ignoreMissingProviders Whether to ignore errors caused by missing file system providers. Defaults to `true`.
   * @returns A promise that resolves to the result of the delegate function, or `null` if the operation is skipped due to unsupported schemes or missing providers.
   * @throws Re-throws any error encountered during the operation, except for missing provider errors when `ignoreMissingProviders` is `true`.
   */
  private async fsOperation<T>(
    uri: vscode.Uri,
    delegate: (uri: vscode.Uri) => T,
    ignoreMissingProviders = true,
  ): Promise<T | null> {
    const scheme = uri.scheme;
    if (ignoreMissingProviders && UNSUPPORTED_SCHEMES.has(scheme)) {
      return null;
    }
    try {
      return await delegate(uri);
    } catch (err) {
      const error = err instanceof Error ? err : undefined;
      if (
        ignoreMissingProviders &&
        //see https://github.com/microsoft/vscode/blob/c9c54f9e775e5f57d97bef796797b5bc670c8150/src/vs/workbench/api/common/extHostFileSystemConsumer.ts#L230
        (error?.name === NO_FS_PROVIDER_ERROR ||
          error?.message.includes(NO_FS_PROVIDER_ERROR) === true)
      ) {
        UNSUPPORTED_SCHEMES.add(scheme);
        // 上の条件が真になるのは error がある場合だけのため、ここでは非 nullish。
        console.log(`Ignoring missing provider error:`, error.message);
        return null;
      }
      throw err;
    }
  }

  showVirtualFile(name: string, contents: string) {
    vscode.workspace
      .openTextDocument(
        vscode.Uri.parse(
          `${
            VsCodeExtension.continueVirtualDocumentScheme
          }:${encodeURIComponent(name)}?${encodeURIComponent(contents)}`,
        ),
      )
      .then((doc) => {
        vscode.window.showTextDocument(doc, { preview: false });
      });
  }

  async getUserSecret(key: string) {
    // Check if secret already exists in VS Code settings (global)
    let secret = vscode.workspace.getConfiguration(EXTENSION_NAME).get(key);
    if (typeof secret !== "undefined" && secret !== null) {
      return secret;
    }

    // If not, ask user for secret
    secret = await vscode.window.showInputBox({
      prompt: `${key} のシークレットを入力するか、Enterを押してContinueを無料でお試しください。`,
      password: true,
    });

    // Add secret to VS Code settings
    vscode.workspace
      .getConfiguration(EXTENSION_NAME)
      .update(key, secret, vscode.ConfigurationTarget.Global);

    return secret;
  }

  // ------------------------------------ //
  // Initiate Request

  acceptRejectSuggestion(accept: boolean, key: SuggestionRanges) {
    if (accept) {
      acceptSuggestionCommand(key);
    } else {
      rejectSuggestionCommand(key);
    }
  }

  // ------------------------------------ //
  // Respond to request

  // Checks to see if the editor is a code editor.
  // In some cases vscode.window.visibleTextEditors can return non-code editors
  // e.g. terminal editors in side-by-side mode
  private documentIsCode(uri: vscode.Uri) {
    return uri.scheme === "file" || uri.scheme === "vscode-remote";
  }

  getOpenFiles(): vscode.Uri[] {
    return vscode.window.tabGroups.all
      .flatMap((group) => group.tabs)
      .filter(
        (tab) =>
          tab.input instanceof vscode.TabInputText &&
          this.documentIsCode(tab.input.uri),
      )
      .map((tab) => (tab.input as vscode.TabInputText).uri);
  }

  async saveFile(uri: vscode.Uri): Promise<void> {
    const saves = vscode.window.visibleTextEditors
      .filter((editor) => this.documentIsCode(editor.document.uri))
      .filter((editor) =>
        URI.equal(editor.document.uri.toString(), uri.toString()),
      )
      .map((editor) => Promise.resolve(editor.document.save()));
    // Await the save (including any formatter running on save) so callers can
    // treat completion as "content is persisted". Without this, the returned
    // promise resolves at save-request time and the agent turn can advance
    // before slow formatters finish.
    await Promise.all(saves);
  }

  async readRangeInFile(uri: vscode.Uri, range: vscode.Range): Promise<string> {
    const buffer = await this.readFile(uri);
    if (buffer === null) {
      return "";
    }
    const contents = new TextDecoder().decode(buffer);
    const lines = contents.split("\n");
    return `${lines
      .slice(range.start.line, range.end.line)
      .join("\n")}\n${lines[
      range.end.line < lines.length - 1 ? range.end.line : lines.length - 1
    ].slice(0, range.end.character)}`;
  }

  async getTerminalContents(commands = -1): Promise<string> {
    const tempCopyBuffer = await vscode.env.clipboard.readText();
    if (commands < 0) {
      await vscode.commands.executeCommand(
        "workbench.action.terminal.selectAll",
      );
    } else {
      for (let i = 0; i < commands; i++) {
        await vscode.commands.executeCommand(
          "workbench.action.terminal.selectToPreviousCommand",
        );
      }
    }
    await vscode.commands.executeCommand(
      "workbench.action.terminal.copySelection",
    );
    await vscode.commands.executeCommand(
      "workbench.action.terminal.clearSelection",
    );
    let terminalContents = (await vscode.env.clipboard.readText()).trim();
    await vscode.env.clipboard.writeText(tempCopyBuffer);

    if (tempCopyBuffer === terminalContents) {
      // This means there is no terminal open to select text from
      return "";
    }

    // Sometimes the above won't successfully separate by command, so we attempt manually
    const lines = terminalContents.split("\n");
    const lastLine = lines.pop()?.trim();
    if (lastLine !== undefined && lastLine !== "") {
      let i = lines.length - 1;
      while (i >= 0 && !lines[i].trim().startsWith(lastLine)) {
        i--;
      }
      terminalContents = lines.slice(Math.max(i, 0)).join("\n");
    }

    return terminalContents;
  }

  private async _getThreads(session: vscode.DebugSession): Promise<Thread[]> {
    const threadsResponse: unknown = await session.customRequest("threads");
    if (!isRecord(threadsResponse) || !Array.isArray(threadsResponse.threads)) {
      return [];
    }
    const threads = threadsResponse.threads.flatMap(
      (thread: unknown): Thread[] =>
        isRecord(thread) && typeof thread.id === "number"
          ? [{ id: thread.id, name: optionalString(thread.name) ?? "" }]
          : [],
    );
    return threads
      .filter((thread) => threadStopped.get(thread.id) === true)
      .sort((a, b) => a.id - b.id);
  }

  async getAvailableThreads(): Promise<Thread[]> {
    const session = vscode.debug.activeDebugSession;
    if (!session) {
      return [];
    }

    return this._getThreads(session);
  }

  async getDebugLocals(threadIndex = 0): Promise<string> {
    const session = vscode.debug.activeDebugSession;

    if (!session) {
      vscode.window.showWarningMessage(
        "アクティブなデバッグセッションが見つからないため、LLMにデバッグコンテキストは提供されません。",
      );
      return "";
    }

    const traceResponse: unknown = await session.customRequest("stackTrace", {
      threadId: threadIndex,
      startFrame: 0,
    });
    const frameId = parseDebugStackFrames(traceResponse)[0]?.id;
    if (frameId === undefined) {
      return "";
    }

    const scopesResponse: unknown = await session.customRequest("scopes", {
      frameId,
    });
    const variablesReference =
      parseDebugScopes(scopesResponse)[0]?.variablesReference;
    if (variablesReference === undefined) {
      return "";
    }

    const variablesResponse: unknown = await session.customRequest(
      "variables",
      {
        variablesReference,
      },
    );
    const variables: DebugVariable[] =
      isRecord(variablesResponse) && Array.isArray(variablesResponse.variables)
        ? variablesResponse.variables.flatMap((variable: unknown) =>
            isRecord(variable)
              ? [
                  {
                    name: optionalString(variable.name),
                    type: optionalString(variable.type),
                    value: optionalString(variable.value),
                  },
                ]
              : [],
          )
        : [];

    const variableContext = variables
      .filter((variable) => variable.type !== "global")
      .reduce(
        (acc, variable) =>
          `${acc}\nname: ${variable.name}, type: ${variable.type}, ` +
          `value: ${variable.value}`,
        "",
      );

    return variableContext;
  }

  async getTopLevelCallStackSources(
    threadIndex: number,
    stackDepth = 3,
  ): Promise<string[]> {
    const session = vscode.debug.activeDebugSession;
    if (!session) {
      return [];
    }

    const traceResponse: unknown = await session.customRequest("stackTrace", {
      threadId: threadIndex,
      startFrame: 0,
    });
    const stackFrames = parseDebugStackFrames(traceResponse);

    return Promise.all(
      stackFrames.slice(0, stackDepth).map(async (stackFrame) => {
        if (stackFrame.id === undefined) {
          return this.retrieveSource(stackFrame);
        }
        const scopesResponse: unknown = await session.customRequest("scopes", {
          frameId: stackFrame.id,
        });

        const scopes = parseDebugScopes(scopesResponse);
        const scope = scopes.length > 0 ? scopes[0] : undefined;

        return this.retrieveSource(
          scope?.source !== undefined && !_.isEmpty(scope.source)
            ? scope
            : stackFrame,
        );
      }),
    );
  }

  private async retrieveSource(
    sourceContainer: DebugSourceContainer,
  ): Promise<string> {
    const source = sourceContainer.source;
    if (source === undefined) {
      return "";
    }

    const sourceRef = source.sourceReference;
    if (sourceRef !== undefined && sourceRef > 0) {
      // according to the spec, source might be ony available in a debug session
      // not yet able to test this branch
      const session = vscode.debug.activeDebugSession;
      if (!session) {
        return "";
      }
      const sourceResponse: unknown = await session.customRequest("source", {
        source,
        sourceReference: sourceRef,
      });
      return isRecord(sourceResponse)
        ? (optionalString(sourceResponse.content) ?? "")
        : "";
    }
    const { line, endLine } = sourceContainer;
    // line / endLine は 1 始まりのため、0 や NaN は従来どおり
    // 「位置情報なし」として扱う。
    if (
      line !== undefined &&
      line !== 0 &&
      !Number.isNaN(line) &&
      endLine !== undefined &&
      endLine !== 0 &&
      !Number.isNaN(endLine)
    ) {
      return this.readRangeInFile(
        vscode.Uri.parse(source.path ?? ""),
        new vscode.Range(
          line - 1, // The line number from scope response starts from 1
          sourceContainer.column ?? 0,
          endLine - 1,
          sourceContainer.endColumn ?? 0,
        ),
      );
    } else if (line !== undefined && line !== 0 && !Number.isNaN(line)) {
      // fall back to 5 line of context
      return this.readRangeInFile(
        vscode.Uri.parse(source.path ?? ""),
        new vscode.Range(Math.max(0, line - 3), 0, line + 2, 0),
      );
    }
    return "unavailable";
  }

  private _getRepo(forDirectory: vscode.Uri): Promise<Repository | undefined> {
    // Use the native git extension to get the branch name
    const extension =
      vscode.extensions.getExtension<GitExtension>("vscode.git");
    if (
      typeof extension === "undefined" ||
      !extension.isActive ||
      typeof vscode.workspace.workspaceFolders === "undefined"
    ) {
      return Promise.resolve(undefined);
    }

    try {
      const git = extension.exports.getAPI(1);
      return Promise.resolve(git.getRepository(forDirectory) ?? undefined);
    } catch (e) {
      this._repoWasNone = true;
      console.warn("Git not found: ", e);
      return Promise.resolve(undefined);
    }
  }

  private _getRepositories(): Repository[] | undefined {
    const extension =
      vscode.extensions.getExtension<GitExtension>("vscode.git");
    if (
      typeof extension === "undefined" ||
      !extension.isActive ||
      typeof vscode.workspace.workspaceFolders === "undefined"
    ) {
      return undefined;
    }

    try {
      const git = extension.exports.getAPI(1);
      return git.repositories;
    } catch (e) {
      this._repoWasNone = true;
      console.warn("Git not found: ", e);
      return undefined;
    }
  }

  private _repoWasNone = false;
  private readonly repoCache = new Map<string, Repository>();
  private static readonly secondsToWaitForGitToLoad =
    process.env.NODE_ENV === "test" ? 1 : 20;
  async getRepo(forDirectory: vscode.Uri): Promise<Repository | undefined> {
    const workspaceDirs = this.getWorkspaceDirectories().map((dir) =>
      dir.toString(),
    );
    const { foundInDir } = findUriInDirs(
      forDirectory.toString(),
      workspaceDirs,
    );
    if (foundInDir !== null && foundInDir !== "") {
      // Check if the repository is already cached
      const cachedRepo = this.repoCache.get(foundInDir);
      if (cachedRepo) {
        return cachedRepo;
      }
    }

    let repo = await this._getRepo(forDirectory);

    let i = 0;
    while (
      repo?.state.HEAD?.name === undefined ||
      repo.state.HEAD.name === ""
    ) {
      if (this._repoWasNone) {
        return undefined;
      }

      await new Promise((resolve) => setTimeout(resolve, 1000));
      i++;
      if (i >= VsCodeIdeUtils.secondsToWaitForGitToLoad) {
        this._repoWasNone = true;
        return undefined;
      }
      repo = await this._getRepo(forDirectory);
    }

    if (foundInDir !== null && foundInDir !== "") {
      // Cache the repository for the parent directory
      this.repoCache.set(foundInDir, repo);
    }

    return repo;
  }

  async getGitRoot(forDirectory: vscode.Uri): Promise<vscode.Uri | undefined> {
    const repo = await this.getRepo(forDirectory);
    return repo?.rootUri;
  }

  async getBranch(forDirectory: vscode.Uri) {
    const repo = await this.getRepo(forDirectory);
    const branchName = repo?.state.HEAD?.name;
    if (branchName === undefined) {
      try {
        const { stdout } = await asyncExec("git rev-parse --abbrev-ref HEAD", {
          cwd: forDirectory.fsPath,
        });
        return stdout.trim() || "NONE";
      } catch (_e) {
        return "NONE";
      }
    }

    return branchName || "NONE";
  }

  private splitDiff(diffString: string): string[] {
    const fileDiffHeaderRegex = /(?=diff --git a\/.* b\/.*)/;

    const diffs = diffString.split(fileDiffHeaderRegex);

    if (diffs[0].trim() === "") {
      diffs.shift();
    }

    return diffs;
  }

  async getDiff(includeUnstaged: boolean): Promise<string[]> {
    const diffs: string[] = [];

    const repos = this._getRepositories();

    try {
      if (repos) {
        for (const repo of repos) {
          const staged = await repo.diff(true);

          diffs.push(staged);
          if (includeUnstaged) {
            const unstaged = await repo.diff(false);
            diffs.push(unstaged);
          }
        }
      }

      return diffs.flatMap((diff) => this.splitDiff(diff));
    } catch (e) {
      console.error(e);
      return [];
    }
  }
}
