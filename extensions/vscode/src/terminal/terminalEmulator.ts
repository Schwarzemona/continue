// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
/* Terminal emulator - commented because node-pty is causing problems. */

import * as os from "node:os";

import { longestCommonSubsequence } from "core/util/lcs";
import stripAnsi from "strip-ansi";
import * as vscode from "vscode";

function loadNativeModule<T>(id: string): T | null {
  try {
    // VS Code の appRoot 配下の native モジュールを同期的に読み込むための
    // 意図的な require（動的 import では同期に読めず、パスも実行時解決）。
    // 読み込んだモジュールの形は呼び出し側が型引数で宣言する境界のため、
    // unknown で受けてからその型へ寄せる。
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded: unknown = require(
      `${vscode.env.appRoot}/node_modules.asar/${id}`,
    );
    return loaded as T;
  } catch (_err) {
    // ignore
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const loaded: unknown = require(`${vscode.env.appRoot}/node_modules/${id}`);
    return loaded as T;
  } catch (_err) {
    // ignore
  }

  return null;
}

interface PtyProcess {
  onData: (cb: (data: string) => void) => void;
  write: (data: string) => void;
  kill: () => void;
}

interface NodePtyModule {
  spawn: (
    file: string,
    args: string[],
    options: {
      name: string;
      cols: number;
      rows: number;
      cwd: string | undefined;
      env: Record<string, string | undefined>;
      useConpty: boolean;
    },
  ) => PtyProcess;
}

const pty = loadNativeModule<NodePtyModule>("node-pty");

function getDefaultShell(): string {
  if (process.platform === "win32") {
    const comspec = process.env.COMSPEC;
    return comspec !== undefined && comspec !== "" ? comspec : "cmd.exe";
  }
  const shell = os.userInfo().shell;
  return shell !== null && shell !== "" ? shell : "cmd";
}

function getRootDir(): string | undefined {
  const isWindows = os.platform() === "win32";
  let cwd = isWindows ? process.env.USERPROFILE : process.env.HOME;
  if (
    vscode.workspace.workspaceFolders &&
    vscode.workspace.workspaceFolders.length > 0
  ) {
    cwd = vscode.workspace.workspaceFolders[0].uri.fsPath;
  }
  return cwd;
}

export class CapturedTerminal {
  private readonly terminal: vscode.Terminal;
  private readonly shellCmd: string;
  private readonly ptyProcess: PtyProcess;

  private readonly shellPrompt: string | undefined = undefined;
  private dataBuffer = "";

  private onDataListeners: ((data: string) => void)[] = [];

  show() {
    this.terminal.show();
  }

  isClosed(): boolean {
    return this.terminal.exitStatus !== undefined;
  }

  private readonly commandQueue: [string, (output: string) => void][] = [];
  private readonly hasRunCommand = false;

  private dataEndsInPrompt(strippedData: string): boolean {
    const lines = strippedData.split("\n");
    const lastLine = lines[lines.length - 1];

    return (
      lines.length > 0 &&
      (((lastLine.includes("bash-") || lastLine.includes(") $ ")) &&
        lastLine.includes("$")) ||
        (lastLine.includes("]> ") && lastLine.includes(") [")) ||
        (lastLine.includes(" (") && lastLine.includes(")>")) ||
        (typeof this.commandPromptString !== "undefined" &&
          (lastLine.includes(this.commandPromptString) ||
            this.commandPromptString.length -
              longestCommonSubsequence(lastLine, this.commandPromptString)
                .length <
              3)))
    );
  }

  private async waitForCommandToFinish() {
    return new Promise<string>((resolve, _reject) => {
      this.onDataListeners.push((data: string) => {
        const strippedData = stripAnsi(data);
        this.dataBuffer += strippedData;
        if (this.dataEndsInPrompt(strippedData)) {
          resolve(this.dataBuffer);
          this.dataBuffer = "";
          this.onDataListeners = [];
        }
      });
    });
  }

  async runCommand(command: string): Promise<string> {
    if (this.commandQueue.length === 0) {
      return new Promise((resolve) => {
        this.commandQueue.push([command, resolve]);

        void (async () => {
          while (this.commandQueue.length > 0) {
            // 外側の引数 `command` と Promise の `resolve` を shadow しないため、
            // queued と接頭辞を付ける。
            const queued = this.commandQueue.shift();
            if (queued === undefined) {
              break;
            }
            const [queuedCommand, queuedResolve] = queued;

            // Refresh the command prompt string every time in case it changes
            await this.refreshCommandPromptString();

            this.terminal.sendText(queuedCommand);
            const output = await this.waitForCommandToFinish();
            queuedResolve(output);
          }
        })();
      });
    }
    return new Promise((resolve, _reject) => {
      this.commandQueue.push([command, resolve]);
    });
  }

  private readonly writeEmitter: vscode.EventEmitter<string>;

  private splitByCommandsBuffer = "";

  splitByCommandsListener(data: string) {
    // Split the output by commands so it can be sent to Continue Server

    const strippedData = stripAnsi(data);
    this.splitByCommandsBuffer += data;
    if (this.dataEndsInPrompt(strippedData)) {
      if (this.onCommandOutput) {
        this.onCommandOutput(stripAnsi(this.splitByCommandsBuffer));
      }
      this.splitByCommandsBuffer = "";
    }
  }

  private runningClearToGetPrompt = false;
  private seenClear = false;
  private commandPromptString: string | undefined = undefined;
  private resolveMeWhenCommandPromptStringFound:
    ((_: unknown) => void) | undefined = undefined;

  private async refreshCommandPromptString(): Promise<string | undefined> {
    // Sends a message that will be received by the terminal to get the command prompt string, see the onData method below in constructor.
    this.runningClearToGetPrompt = true;
    this.terminal.sendText("echo");
    const promise = new Promise((resolve, _reject) => {
      this.resolveMeWhenCommandPromptStringFound = resolve;
    });
    await promise;
    return this.commandPromptString;
  }

  constructor(
    options: { name: string } & Partial<vscode.ExtensionTerminalOptions>,
    private readonly onCommandOutput?: (output: string) => void,
  ) {
    if (!pty) {
      throw new Error("node-pty が利用できません");
    }
    // this.shellCmd = "bash"; // getDefaultShell();
    this.shellCmd = getDefaultShell();

    const env = { ...process.env };
    if (os.platform() !== "win32") {
      env.PATH += `:${["/opt/homebrew/bin", "/opt/homebrew/sbin"].join(":")}`;
    }

    // Create the pseudo terminal
    this.ptyProcess = pty.spawn(this.shellCmd, [], {
      name: "xterm-256color",
      cols: 250, // No way to get the size of VS Code terminal, or listen to resize, so make it just bigger than most conceivable VS Code widths
      rows: 26,
      cwd: getRootDir(),
      env,
      useConpty: true,
    });

    this.writeEmitter = new vscode.EventEmitter<string>();

    this.ptyProcess.onData((data: string) => {
      if (this.runningClearToGetPrompt) {
        if (
          stripAnsi(data)
            .split("\n")
            .flatMap((line) => line.split("\r"))
            .find((line) => line.trim() === "echo") !== undefined
        ) {
          this.seenClear = true;
          return;
        } else if (this.seenClear) {
          const strippedLines = stripAnsi(data)
            .split("\r")
            .filter(
              (line) =>
                line.trim().length > 0 &&
                line.trim() !== "%" &&
                line.trim() !== "⏎",
            );
          const lastLine = strippedLines[strippedLines.length - 1] || "";
          const lines = lastLine
            .split("\n")
            .filter(
              (line) =>
                line.trim().length > 0 &&
                line.trim() !== "%" &&
                line.trim() !== "⏎",
            );
          const commandPromptString = (lines[lines.length - 1] || "").trim();
          if (
            commandPromptString.length > 0 &&
            !commandPromptString.includes("echo")
          ) {
            this.runningClearToGetPrompt = false;
            this.seenClear = false;
            this.commandPromptString = commandPromptString;
            console.log(
              `Found command prompt string: ${this.commandPromptString}`,
            );
            if (this.resolveMeWhenCommandPromptStringFound) {
              this.resolveMeWhenCommandPromptStringFound(undefined);
            }
          }
          return;
        }
      }

      // Pass data through to terminal
      data = data.replace(/⏎[\s\S]+⏎/g, "").replace(/⏎/g, "");
      this.writeEmitter.fire(data);

      this.splitByCommandsListener(data);
      for (const listener of this.onDataListeners) {
        listener(data);
      }
    });

    process.on("exit", () => {
      this.ptyProcess.kill();
    });

    const newPty: vscode.Pseudoterminal = {
      onDidWrite: this.writeEmitter.event,
      open: () => {
        // no-op: pty は上記の構築で起動済みのため、open 時の処理は不要
      },
      close: () => {
        // no-op: pty の停止は process の exit handler で行う
      },
      handleInput: (data) => {
        this.ptyProcess.write(data);
      },
    };

    // Create and clear the terminal
    this.terminal = vscode.window.createTerminal({
      ...options,
      pty: newPty,
    });
    this.terminal.show();
  }
}
