// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import iconv from "iconv-lite";
import childProcess from "node:child_process";
import os from "node:os";
import { ContinueError, ContinueErrorReason } from "../../util/errors";

// Default timeout for terminal commands (30 seconds)
// 長時間化やすいコマンド(ビルド・テストスイート等)は timeoutSeconds で LLM が延長する
const DEFAULT_TOOL_TIMEOUT_MS = 30_000;

// timeoutSeconds で LLM が指定できる範囲(秒)
const MIN_TIMEOUT_SECONDS = 1;
const MAX_TIMEOUT_SECONDS = 3_600;

// maxOutputBytes 未指定時の、LLM へ返す出力のバイト上限
const DEFAULT_MAX_OUTPUT_BYTES = 65_536;

// SIGTERM 後の猶予期間に SIGKILL へのエスカレーションと stream 破棄を行う。
// 孫プロセスが stdio を掴んだままだと close が発火しないため、
// stream を破棄して解決を進める。
function armKillEscalation(
  childProc: childProcess.ChildProcess,
  isRunning: () => boolean,
): ReturnType<typeof setTimeout> {
  return setTimeout(() => {
    if (isRunning()) {
      killProcessTree(childProc, "SIGKILL");
    }
    childProc.stdout?.destroy();
    childProc.stderr?.destroy();
  }, 5_000);
}

// Node reports `code === null` when the shell was killed (timeout, user cancel).
// GUI の status 判定は /失敗|タイムアウト|停止/ で failed に、バックグラウンド で background に分流する。
interface CommandCompletion {
  succeeded: boolean;
  status: string;
  reason: string;
}

function getCompletionStatus(
  code: number | null,
  signal: NodeJS.Signals | null,
  timedOut: boolean,
  stopped: boolean,
  timeoutMs: number,
): CommandCompletion {
  if (timedOut) {
    const duration = formatDuration(timeoutMs);
    return {
      succeeded: false,
      status: `コマンドが${duration}でタイムアウトして停止`,
      reason: "タイムアウトして停止",
    };
  }
  if (code === null) {
    const reason = `信号 ${signal ?? "不明"} で停止`;
    return { succeeded: false, status: `コマンドが${reason}`, reason };
  }
  // Windowsではkill後も終了コードが返るため、停止依頼フラグで中止を判定する
  if (stopped) {
    const reason = "中止されて停止";
    return { succeeded: false, status: `コマンドが${reason}`, reason };
  }
  if (code === 0) {
    return { succeeded: true, status: "実行完了", reason: "完了" };
  }
  const reason = `終了コード${code}で失敗`;
  return { succeeded: false, status: `コマンドが${reason}`, reason };
}

// Automatically decode the buffer according to the platform to avoid garbled Chinese
function getDecodedOutput(data: Buffer): string {
  if (process.platform === "win32") {
    try {
      let out = iconv.decode(data, "utf-8");
      if (/�/.test(out)) {
        out = iconv.decode(data, "gbk");
      }
      return out;
    } catch {
      return iconv.decode(data, "gbk");
    }
  } else {
    return data.toString();
  }
} // Simple helper function to use login shell on Unix/macOS and PowerShell on Windows
function getShellCommand(command: string): { shell: string; args: string[] } {
  if (process.platform === "win32") {
    // Windows: Use PowerShell
    return {
      shell: "pwsh.exe",
      args: ["-NoLogo", "-ExecutionPolicy", "Bypass", "-Command", command],
    };
  } else {
    // Unix/macOS: Use login shell to source .bashrc/.zshrc etc.
    const userShell = process.env.SHELL || "/bin/bash";
    return { shell: userShell, args: ["-l", "-c", command] };
  }
}

function getOptionalNumberArg(
  args: Record<string, unknown> | undefined,
  argName: string,
): number | undefined {
  const value = args?.[argName];
  if (value === undefined || value === null) {
    return undefined;
  }
  const num = typeof value === "string" ? Number(value) : value;
  if (typeof num !== "number" || !Number.isFinite(num)) {
    throw new Error(
      `Argument \`${argName}\` must be a finite number (type number)`,
    );
  }
  return Math.floor(num);
}

function getTimeoutMs(args: Record<string, unknown>): number {
  const seconds = getOptionalNumberArg(args, "timeoutSeconds");
  if (seconds === undefined) {
    return DEFAULT_TOOL_TIMEOUT_MS;
  }
  const clamped = Math.min(
    Math.max(seconds, MIN_TIMEOUT_SECONDS),
    MAX_TIMEOUT_SECONDS,
  );
  return clamped * 1_000;
}

/** 表示用の時間表記（60秒以上で分数割切なら「N分」、それ以外は「N秒」） */
function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1_000);
  return seconds >= 60 && seconds % 60 === 0
    ? `${seconds / 60}分`
    : `${seconds}秒`;
}

/** includePattern を実行前にコンパイル。不正指定ならコマンドを実行せずに失敗させる */
function compileIncludePattern(pattern: unknown): RegExp | undefined {
  if (typeof pattern !== "string" || !pattern.trim()) {
    return undefined;
  }
  try {
    return new RegExp(pattern);
  } catch {
    throw new ContinueError(
      ContinueErrorReason.SearchExecutionFailed,
      `includePattern が無効な正規表現です: ${pattern}`,
    );
  }
}

/** LLM へ返す出力に includePattern → tailLines → maxOutputBytes の順で絞込みを適用 */
function filterOutput(
  output: string,
  includeRegex: RegExp | undefined,
  tailLines: number | undefined,
  maxOutputBytes: number,
): string {
  let lines = output.split("\n");
  // 末尾改行による空要素を除外し、tailLines の行数勘定を正確にする
  if (lines.length > 1 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  const notes: string[] = [];

  if (includeRegex) {
    lines = lines.filter((line) => includeRegex.test(line));
    if (lines.length === 0) {
      return "[includePattern に一致する行はありません]";
    }
  }

  if (tailLines !== undefined && lines.length > tailLines) {
    notes.unshift(
      `[末尾${tailLines}行を表示(${lines.length - tailLines}行省略)]`,
    );
    lines = lines.slice(-tailLines);
  }

  let content = lines.join("\n");
  if (Buffer.byteLength(content, "utf8") > maxOutputBytes) {
    // テストログ等で重要なのは末尾なので、末尾を保持して先頭を切り捨てる
    content = Buffer.from(content, "utf8")
      .subarray(-maxOutputBytes)
      .toString("utf8");
    notes.unshift("[出力が大きいため末尾を保持し先頭を切り捨て]");
  }

  return notes.length ? `${notes.join("\n")}\n${content}` : content;
}

import { fileURLToPath } from "node:url";
import type { ToolImpl } from ".";
import { resolveInputPath } from "../../util/pathResolver";
import {
  isProcessBackgrounded,
  isStopRequested,
  killProcessTree,
  markProcessAsRunning,
  removeBackgroundedProcess,
  removeRunningProcess,
  updateProcessOutput,
} from "../../util/processTerminalStates";
import { getBooleanArg, getStringArg } from "../parseArgs";

/**
 * Resolves the working directory from workspace dirs.
 * Falls back to home directory or temp directory if no workspace is available.
 */
function resolveWorkingDirectory(workspaceDirs: string[]): string {
  // Handle file:// URIs (local workspaces)
  const fileWorkspaceDir = workspaceDirs.find((dir) =>
    dir.startsWith("file:/"),
  );
  if (fileWorkspaceDir) {
    try {
      return fileURLToPath(fileWorkspaceDir);
    } catch {
      // fileURLToPath can fail on malformed URIs or in some remote environments
      // Fall through to default handling
    }
  }

  // Handle other URI schemes (vscode-remote://wsl, vscode-remote://ssh-remote, etc.)
  const remoteWorkspaceDir = workspaceDirs.find(
    (dir) => dir.includes("://") && !dir.startsWith("file:/"),
  );
  if (remoteWorkspaceDir) {
    try {
      const url = new URL(remoteWorkspaceDir);
      return decodeURIComponent(url.pathname);
    } catch {
      // Fall through to other handlers
    }
  }

  // Default to user's home directory with fallbacks
  try {
    return process.env.HOME || process.env.USERPROFILE || process.cwd();
  } catch {
    // Final fallback if even process.cwd() fails - use system temp directory
    return os.tmpdir();
  }
}

// Add color-supporting environment variables
const getColorEnv = () => ({
  ...process.env,
  FORCE_COLOR: "1",
  COLORTERM: "truecolor",
  TERM: "xterm-256color",
  CLICOLOR: "1",
  CLICOLOR_FORCE: "1",
});

// Only spawn processes locally when there is no remote workspace.
// With extensionKind: ["ui", "workspace"], the extension host almost always
// runs on the local machine. childProcess.spawn() executes on the extension
// host, so for any remote workspace it would run commands on the wrong machine
// (or fail with ENOENT when the local shell doesn't match the remote OS).
// All remote types delegate to ide.runCommand() which routes through VS Code's
// integrated terminal and executes in the correct remote environment.
const LOCAL_ONLY = ["", "local"];

export const runTerminalCommandImpl: ToolImpl = async (args, extras) => {
  const command = getStringArg(args, "command");
  // Default to waiting for completion if not specified
  const waitForCompletion =
    getBooleanArg(args, "waitForCompletion", false) ?? true;

  const timeoutMs = getTimeoutMs(args);
  const timeoutMsg = `\n[タイムアウト: ${formatDuration(timeoutMs)}経過しました]\n`;
  const includeRegex = compileIncludePattern(args?.includePattern);
  const tailLines = getOptionalNumberArg(args, "tailLines");
  const maxOutputBytes =
    getOptionalNumberArg(args, "maxOutputBytes") ?? DEFAULT_MAX_OUTPUT_BYTES;

  const ideInfo = await extras.ide.getIdeInfo();
  const toolCallId = extras.toolCallId || "";

  if (LOCAL_ONLY.includes(ideInfo.remoteName)) {
    // workingDir は呼び出しごとに解決する（セッション間で cwd は覚えない設計のまま明示指定のみ許容）
    let cwd: string;
    const workingDir = args?.workingDir as string | undefined;
    if (workingDir?.trim()) {
      const resolved = await resolveInputPath(extras.ide, workingDir);
      // resolveInputPath は絶対/チルダ/file:// の存在確認をしないため、ここで確認する
      // （存在しない cwd だと spawn が分かりにくい ENOENT で落ちる）
      if (!resolved || !(await extras.ide.fileExists(resolved.uri))) {
        throw new ContinueError(
          ContinueErrorReason.DirectoryNotFound,
          `workingDir「${workingDir}」を解決できませんでした`,
        );
      }
      cwd = fileURLToPath(resolved.uri);
    } else {
      const workspaceDirs = await extras.ide.getWorkspaceDirs();
      cwd = resolveWorkingDirectory(workspaceDirs);
    }

    // For streaming output
    if (extras.onPartialOutput) {
      try {
        return new Promise((resolve, reject) => {
          let terminalOutput = "";
          let timedOut = false;
          let timeoutId: ReturnType<typeof setTimeout> | undefined;
          let sigkillTimeoutId: ReturnType<typeof setTimeout> | undefined;

          if (!waitForCompletion) {
            const status = "コマンドはバックグラウンドで実行中……";
            if (extras.onPartialOutput) {
              extras.onPartialOutput({
                toolCallId,
                contextItems: [
                  {
                    name: "端末",
                    description: "端末コマンド出力",
                    content: "",
                    status: status,
                  },
                ],
              });
            }
          }

          // Use spawn with color environment
          const { shell, args } = getShellCommand(command);
          const childProc = childProcess.spawn(shell, args, {
            cwd,
            env: getColorEnv(), // Add enhanced environment for colors
          });

          // Track this process for foreground cancellation
          if (toolCallId && waitForCompletion) {
            markProcessAsRunning(
              toolCallId,
              childProc,
              extras.onPartialOutput,
              terminalOutput,
            );
          }

          // Check if the child process is still running.
          // `childProc.killed` only indicates that kill() was called,
          // not that the process has actually exited.
          const isRunning = () =>
            childProc.exitCode === null && childProc.signalCode === null;

          // Set up timeout for waitForCompletion mode
          if (waitForCompletion) {
            timeoutId = setTimeout(() => {
              if (isRunning()) {
                timedOut = true;
                terminalOutput += timeoutMsg;

                // Update UI with timeout message
                if (extras.onPartialOutput) {
                  extras.onPartialOutput({
                    toolCallId,
                    contextItems: [
                      {
                        name: "端末",
                        description: "端末コマンド出力",
                        content: terminalOutput,
                        status: "コマンドタイムアウト",
                      },
                    ],
                  });
                }

                // Try graceful termination first, then escalate after grace period
                killProcessTree(childProc, "SIGTERM");
                sigkillTimeoutId = armKillEscalation(childProc, isRunning);
              }
            }, timeoutMs);
          }

          childProc.stdout?.on("data", (data) => {
            // Skip if this process has been backgrounded
            if (isProcessBackgrounded(toolCallId)) return;

            const newOutput = getDecodedOutput(data);
            terminalOutput += newOutput;

            // Update the tracked output for potential cancellation notifications
            if (toolCallId && waitForCompletion) {
              updateProcessOutput(toolCallId, terminalOutput);
            }

            // Send partial output to UI
            if (extras.onPartialOutput) {
              const status = waitForCompletion
                ? ""
                : "コマンドはバックグラウンドで実行中……";
              extras.onPartialOutput({
                toolCallId,
                contextItems: [
                  {
                    name: "端末",
                    description: "端末コマンド出力",
                    content: terminalOutput,
                    status: status,
                  },
                ],
              });
            }
          });

          childProc.stderr?.on("data", (data) => {
            // Skip if this process has been backgrounded
            if (isProcessBackgrounded(toolCallId)) return;

            const newOutput = getDecodedOutput(data);
            terminalOutput += newOutput;

            // Update the tracked output for potential cancellation notifications
            if (toolCallId && waitForCompletion) {
              updateProcessOutput(toolCallId, terminalOutput);
            }

            // Send partial output to UI, status is not required
            if (extras.onPartialOutput) {
              extras.onPartialOutput({
                toolCallId,
                contextItems: [
                  {
                    name: "端末",
                    description: "端末コマンド出力",
                    content: terminalOutput,
                  },
                ],
              });
            }
          });

          // If we don't need to wait for completion, resolve immediately
          if (!waitForCompletion) {
            const status = "コマンドはバックグラウンドで実行中……";
            resolve([
              {
                name: "端末",
                description: "端末コマンド出力",
                content: terminalOutput,
                status: status,
              },
            ]);
          }

          childProc.on("close", (code, signal) => {
            // Clear timeout on normal completion
            if (timeoutId) {
              clearTimeout(timeoutId);
            }

            // Clear inner SIGKILL timeout if process exits before grace period
            if (sigkillTimeoutId) {
              clearTimeout(sigkillTimeoutId);
            }

            // Clean up process tracking
            if (toolCallId) {
              if (isProcessBackgrounded(toolCallId)) {
                removeBackgroundedProcess(toolCallId);
                return;
              }
              // Remove from foreground tracking if it was tracked
              removeRunningProcess(toolCallId);
            }

            const completion = getCompletionStatus(
              code,
              signal,
              timedOut,
              childProc.killed || isStopRequested(childProc),
              timeoutMs,
            );
            if (waitForCompletion) {
              resolve([
                {
                  name: "端末",
                  description: "端末コマンド出力",
                  content: filterOutput(
                    terminalOutput,
                    includeRegex,
                    tailLines,
                    maxOutputBytes,
                  ),
                  status: completion.status,
                },
              ]);
            } else {
              // Already resolved, just update the UI with final output
              if (extras.onPartialOutput) {
                const status = completion.succeeded
                  ? "\nバックグラウンド処理完了"
                  : `\nバックグラウンド処理が${completion.reason}`;
                extras.onPartialOutput({
                  toolCallId,
                  contextItems: [
                    {
                      name: "端末",
                      description: "端末コマンド出力",
                      content: terminalOutput,
                      status: status,
                    },
                  ],
                });
              }
            }
          });

          childProc.on("error", (error) => {
            // Clear timeout on error
            if (timeoutId) {
              clearTimeout(timeoutId);
            }

            // Clear SIGKILL timeout to prevent delayed kill after rejection
            if (sigkillTimeoutId) {
              clearTimeout(sigkillTimeoutId);
            }

            // Clean up process tracking
            if (toolCallId) {
              if (isProcessBackgrounded(toolCallId)) {
                removeBackgroundedProcess(toolCallId);
                return;
              }
              // Remove from foreground tracking if it was tracked
              removeRunningProcess(toolCallId);
            }

            reject(error);
          });
        });
      } catch (error: any) {
        throw error;
      }
    } else {
      // Fallback to non-streaming for older clients
      if (waitForCompletion) {
        // Standard execution, waiting for completion
        try {
          // Use spawn approach for consistency with streaming version
          const { shell: nonStreamingShell, args: nonStreamingArgs } =
            getShellCommand(command);
          const output = await new Promise<{ stdout: string; stderr: string }>(
            (resolve, reject) => {
              let timedOut = false;
              let timeoutId: ReturnType<typeof setTimeout> | undefined;
              let sigkillTimeoutId: ReturnType<typeof setTimeout> | undefined;

              const childProc = childProcess.spawn(
                nonStreamingShell,
                nonStreamingArgs,
                {
                  cwd,
                  env: getColorEnv(),
                },
              );

              // Track this process for foreground cancellation
              if (toolCallId) {
                markProcessAsRunning(toolCallId, childProc, undefined, "");
              }

              let stdout = "";
              let stderr = "";

              // Check if the child process is still running.
              // `childProc.killed` only indicates that kill() was called,
              // not that the process has actually exited.
              const isRunning = () =>
                childProc.exitCode === null && childProc.signalCode === null;

              // Set up timeout
              timeoutId = setTimeout(() => {
                if (isRunning()) {
                  timedOut = true;
                  stderr += timeoutMsg;

                  // Try graceful termination first, then escalate after grace period
                  killProcessTree(childProc, "SIGTERM");
                  sigkillTimeoutId = armKillEscalation(childProc, isRunning);
                }
              }, timeoutMs);

              childProc.stdout?.on("data", (data) => {
                stdout += getDecodedOutput(data);
              });

              childProc.stderr?.on("data", (data) => {
                stderr += getDecodedOutput(data);
              });

              childProc.on("close", (code, signal) => {
                // Clear outer timeout
                if (timeoutId) {
                  clearTimeout(timeoutId);
                }

                // Clear inner SIGKILL timeout if process exits before grace period
                if (sigkillTimeoutId) {
                  clearTimeout(sigkillTimeoutId);
                }

                // Clean up process tracking
                if (toolCallId) {
                  removeRunningProcess(toolCallId);
                }

                const completion = getCompletionStatus(
                  code,
                  signal,
                  timedOut,
                  childProc.killed || isStopRequested(childProc),
                  timeoutMs,
                );
                if (completion.succeeded) {
                  resolve({ stdout, stderr });
                } else {
                  const error = new ContinueError(
                    ContinueErrorReason.CommandExecutionFailed,
                    completion.status,
                  );
                  (error as any).stderr = stderr;
                  reject(error);
                }
              });

              childProc.on("error", (error) => {
                // Clear timeout on error
                if (timeoutId) {
                  clearTimeout(timeoutId);
                }

                // Clear SIGKILL timeout to prevent delayed kill after rejection
                if (sigkillTimeoutId) {
                  clearTimeout(sigkillTimeoutId);
                }

                // Clean up process tracking
                if (toolCallId) {
                  removeRunningProcess(toolCallId);
                }
                reject(error);
              });
            },
          );

          const status = "実行完了";
          return [
            {
              name: "端末",
              description: "端末コマンドの出力",
              content: filterOutput(
                output.stdout ?? "",
                includeRegex,
                tailLines,
                maxOutputBytes,
              ),
              status: status,
            },
          ];
        } catch (error: any) {
          const status = `コマンドが失敗しました: ${error.message || error.toString()}`;
          return [
            {
              name: "端末",
              description: "端末コマンドの出力",
              content: filterOutput(
                error.stderr ?? error.toString(),
                includeRegex,
                tailLines,
                maxOutputBytes,
              ),
              status: status,
            },
          ];
        }
      } else {
        // For non-streaming but also not waiting for completion, use spawn
        // but don't attach any listeners other than error
        try {
          // Use spawn with color environment
          const { shell: detachedShell, args: detachedArgs } =
            getShellCommand(command);
          const childProc = childProcess.spawn(detachedShell, detachedArgs, {
            cwd,
            env: getColorEnv(), // Add color environment
            // Detach the process so it's not tied to the parent
            detached: true,
            // Redirect to /dev/null equivalent (works cross-platform)
            stdio: "ignore",
          });

          // Even for detached processes, add event handlers to clean up the background process map
          childProc.on("close", () => {
            if (isProcessBackgrounded(toolCallId)) {
              removeBackgroundedProcess(toolCallId);
            }
          });

          childProc.on("error", () => {
            if (isProcessBackgrounded(toolCallId)) {
              removeBackgroundedProcess(toolCallId);
            }
          });

          // Unref the child to allow the Node.js process to exit
          childProc.unref();
          const status = "コマンドはバックグラウンドで実行中……";
          return [
            {
              name: "端末",
              description: "端末コマンドの出力",
              content: status,
              status: status,
            },
          ];
        } catch (error: any) {
          const status = `コマンドが失敗しました: ${error.message || error.toString()}`;
          return [
            {
              name: "端末",
              description: "端末コマンドの出力",
              content: status,
              status: status,
            },
          ];
        }
      }
    }
  }

  // For remote environments (SSH, WSL, Dev Container, Codespaces, etc.),
  // delegate to VS Code's integrated terminal which handles remote execution.
  // Note: output capture and waitForCompletion are not yet supported for remotes.
  await extras.ide.runCommand(command);
  return [
    {
      name: "端末",
      description: "端末コマンドの出力",
      content: "リモート端末でコマンドを実行",
      status: "実行",
    },
  ];
};
