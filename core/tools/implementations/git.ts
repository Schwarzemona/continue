// File name: git.ts
// © 2026 Schwarzemona All rights reserved.
import type { IDE } from "../..";
import {
  createGetDiffFn,
  GitDiffCache,
} from "../../autocomplete/snippets/gitDiffCache";
import { ContinueError, ContinueErrorReason } from "../../util/errors";
import { resolveInputPath } from "../../util/pathResolver";
import { localPathOrUriToPath, localPathToUri } from "../../util/pathToUri";

/** git 自体の対話(認証プロンプト等)でハングさせないための global 引数 */
const GIT_GLOBAL_ARGS = ["--no-pager", "-c", "core.quotepath=false"];

/** shell の引用符が不要な安全な文字だけ */
const SAFE_TOKEN = /^[A-Za-z0-9._/:@+=,-]+$/;

/** HEAD, HEAD~1, HEAD^, main, origin/main などの ref 形式だけを許可する */
const REF = /^[A-Za-z0-9_@][A-Za-z0-9._/@-]*(?:[~^]\d*)?$/;

function isWindowsShell(): boolean {
  return process.platform === "win32";
}

export function quoteGitArg(arg: string, win = isWindowsShell()): string {
  // 制御文字そのものを拒否するための意図的な正規表現（no-control-regex は検出自的のため例外）
  // eslint-disable-next-line no-control-regex
  if (/[\u0000\r\n]/.test(arg)) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      "gitの引数に改行は使用できません",
    );
  }
  if (SAFE_TOKEN.test(arg)) {
    return arg;
  }
  if (win) {
    // cmd.exe 経由。git の引数パーサ向けに " を \" でエスケープする
    return `"${arg.replace(/"/g, '\\"')}"`;
  }
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

export function buildGitCommand(
  args: string[],
  win = isWindowsShell(),
): string {
  const git = ["git", ...GIT_GLOBAL_ARGS, ...args]
    .map((arg) => quoteGitArg(arg, win))
    .join(" ");
  return win
    ? `set "GIT_TERMINAL_PROMPT=0" && ${git}`
    : `GIT_TERMINAL_PROMPT=0 ${git}`;
}

/** ref として渡してよい文字列かを検証する */
export function assertValidRef(ref: string): string {
  if (!REF.test(ref)) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      `不正なref指定です: ${ref}`,
    );
  }
  return ref;
}

/** 改行は許容し、他の制御文字を拒否する */
export function normalizeCommitMessage(message: string): string {
  const normalized = message.replace(/\r\n?/g, "\n").trimEnd();
  if (!normalized.trim()) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      "コミットメッセージが空です",
    );
  }
  // 改行以外的の制御文字を拒否するための意図的な正規表現（no-control-regex は検出自的のため例外）
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(normalized)) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      "コミットメッセージに改行以外の制御文字は使用できません",
    );
  }
  return `${normalized}\n`;
}

/** .git 内のコミットメッセージ用ファイルパス(git作業ツリーを汚さない) */
async function getCommitMessageFile(ide: IDE, cwd: string): Promise<string> {
  const { stdout } = await runGit(
    ide,
    ["rev-parse", "--absolute-git-dir"],
    cwd,
  );
  const gitDir = stdout.trim().replace(/\\/g, "/").replace(/\/+$/, "");
  if (!gitDir) {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      ".gitディレクトリを解決できませんでした",
    );
  }
  return `${gitDir}/CONTINUE_COMMIT_MSG`;
}

/**
 * メッセージはシェル引数へ渡すと引用符と改行で壊れるため、
 * .git 内のファイルへ書き出して git commit -F で読ませる。
 */
export async function commitWithMessageFile(
  ide: IDE,
  cwd: string,
  message: string,
): Promise<void> {
  const messageFile = await getCommitMessageFile(ide, cwd);
  const messageUri = localPathToUri(messageFile);
  await ide.writeFile(messageUri, normalizeCommitMessage(message));
  try {
    await runGit(ide, ["commit", "-F", messageFile], cwd);
  } finally {
    try {
      await ide.removeFile(messageUri);
    } catch {
      // 後片付けの失敗はコミット結果へ影響しない
    }
  }
}

const GIT_ERROR_HINTS: [RegExp, string][] = [
  [
    /not a git repository/i,
    "gitリポジトリが見つかりません。path にリポジトリ内のディレクトリを指定してください",
  ],
  [
    /index\.lock/i,
    "gitのロックファイルが残っています。他のgit操作が実行中なのでuserに報告してください",
  ],
  [
    /CONFLICT|Automatic merge failed|merge did not complete/i,
    "コンフリクトです。解決は人間が行う必要があります",
  ],
  [
    /could not detach HEAD|local changes (?:would be|could not be) overwritten|Your local changes/i,
    "未コミットの変更が妨げています。先にgit_commitしてください",
  ],
  [
    /Not possible to fast-forward|not possible to fast-forward/i,
    "fast-forwardできません。userに確認してください",
  ],
  [
    /non-fast-forward|fetch first|Updates were rejected/i,
    "リモートが進んでいます。先にgit_pullしてください",
  ],
  [
    /no upstream branch|no tracking information/i,
    "upstreamが未設定です。setUpstreamをtrueにしてください",
  ],
  [
    /nothing to commit|nothing added to commit/i,
    "コミット対象の変更がありません",
  ],
  [
    /terminal prompts disabled|could not read (?:Username|Password)|Authentication failed/i,
    "認証が必要です。gitの操作はuserが手動で行ってください",
  ],
  [
    /Please (?:tell me who you are|set your name|set an email)|empty ident name/i,
    "gitの実行者名・メールが未設定です。userへ確認してください",
  ],
  [
    /does not exist in|pathspec|did not match any file|does not have a commit|unknown revision|invalid object name/i,
    "指定されたパスまたはrefがリポジトリに存在しません",
  ],
];

export function toGitError(err: unknown): ContinueError {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : JSON.stringify(err);
  const message = raw.trim() || "gitコマンドの実行に失敗しました";
  const hint = GIT_ERROR_HINTS.find(([pattern]) => pattern.test(message))?.[1];
  return new ContinueError(
    ContinueErrorReason.CommandExecutionFailed,
    hint !== undefined && hint !== "" ? `${message}\n→ ${hint}` : message,
  );
}

export interface GitResult {
  stdout: string;
  stderr: string;
}

export async function runGit(
  ide: IDE,
  args: string[],
  cwd: string,
): Promise<GitResult> {
  try {
    const [stdout, stderr] = await ide.subprocess(buildGitCommand(args), cwd);
    return { stdout, stderr };
  } catch (e) {
    throw toGitError(e);
  }
}

export interface GitRepoDir {
  cwd: string;
  isWithinWorkspace: boolean;
}

/**
 * git を実行するディレクトリを解決する(-C 相当)。
 * git は上位へ遡って .git を探すため、リポジトリのサブディレクトリでも機能する。
 */
export async function resolveGitRepoDir(
  ide: IDE,
  path?: string,
): Promise<GitRepoDir> {
  if (path === undefined || path === "") {
    const [workspaceDir] = await ide.getWorkspaceDirs();
    if (!workspaceDir) {
      throw new ContinueError(
        ContinueErrorReason.DirectoryNotFound,
        "ワークスペースを解決できませんでした",
      );
    }
    // URIで返すIDEと絶対パスで返すIDEがあるため、両方受けつける
    return {
      cwd: localPathOrUriToPath(workspaceDir),
      isWithinWorkspace: true,
    };
  }

  const resolved = await resolveInputPath(ide, path);
  if (!resolved) {
    throw new ContinueError(
      ContinueErrorReason.DirectoryNotFound,
      `ディレクトリが見つかりません: ${path}`,
    );
  }
  return {
    cwd: localPathOrUriToPath(resolved.uri),
    isWithinWorkspace: resolved.isWithinWorkspace,
  };
}

const toPosix = (p: string) => p.replace(/\\/g, "/").replace(/\/+$/, "");

/** リポジトリルートからの相対パス(git はスラッシュ区切りを要求する) */
export function toRepoRelativePath(absPath: string, repoRoot: string): string {
  const abs = toPosix(absPath);
  const root = toPosix(repoRoot);
  const caseInsensitive = isWindowsShell();
  const absCmp = caseInsensitive ? abs.toLowerCase() : abs;
  const rootCmp = caseInsensitive ? root.toLowerCase() : root;

  if (absCmp === rootCmp) {
    return ".";
  }
  if (!absCmp.startsWith(`${rootCmp}/`)) {
    throw new ContinueError(
      ContinueErrorReason.FileNotFound,
      `ファイルがリポジトリ内のディレクトリ配下にありません: ${absPath}`,
    );
  }
  return abs.slice(root.length + 1);
}

export interface StatusEntry {
  status: string;
  path: string;
}

const UNMERGED = /^[MDU]U$|^UU$|^AA$|^DD$|^UD$|^DU$|^AU$|^AH$/;

export function parsePorcelainStatus(output: string): StatusEntry[] {
  return output
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => ({
      status: line.slice(0, 2),
      path: line
        .slice(3)
        .replace(/^(?:[^"]*-> )?"/, "")
        .replace(/"$/, ""),
    }));
}

export function hasUnmerged(entries: StatusEntry[]): boolean {
  return entries.some((entry) => UNMERGED.test(entry.status));
}

/** 未コミット変更のうち、追跡されているもの(未追跡は切り替えの妨げにならない) */
export function trackedChanges(entries: StatusEntry[]): StatusEntry[] {
  return entries.filter((entry) => entry.status !== "??");
}

export const MAX_GIT_OUTPUT_LINES = 300;
export const MAX_GIT_DIFF_LINES = 2000;

export function truncateGitOutput(
  text: string,
  limit = MAX_GIT_OUTPUT_LINES,
): string {
  const trimmed = text.trimEnd();
  if (!trimmed) {
    return "";
  }
  const lines = trimmed.split("\n");
  if (lines.length <= limit) {
    return trimmed;
  }
  return `${lines.slice(0, limit).join("\n")}\n→ ${lines.length - limit}行を省略しました`;
}

/** 作業ツリーを変えるgit操作の後に、差分キャッシュを失効させる */
export function invalidateDiffCache(ide: IDE): void {
  GitDiffCache.getInstance(createGetDiffFn(ide)).invalidate();
}

export async function getCurrentBranch(ide: IDE, cwd: string): Promise<string> {
  const { stdout } = await runGit(
    ide,
    ["rev-parse", "--abbrev-ref", "HEAD"],
    cwd,
  );
  const branch = stdout.trim();
  if (!branch || branch === "HEAD") {
    throw new ContinueError(
      ContinueErrorReason.CommandExecutionFailed,
      "デタッチドHEADです。branchを指定してください",
    );
  }
  return branch;
}

/** 実行後のブランチ/未コミット変更の状態をまとめて返す */
export async function gitSummaryItem(
  ide: IDE,
  cwd: string,
  name: string,
): Promise<{ name: string; description: string; content: string }> {
  const { stdout } = await runGit(
    ide,
    ["status", "--porcelain=v1", "-uall", "-b"],
    cwd,
  );
  return {
    name,
    description: "git status -sb",
    content: truncateGitOutput(stdout) || "変更はありません",
  };
}
