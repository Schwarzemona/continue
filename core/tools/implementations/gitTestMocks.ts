// File name: gitTestMocks.ts
// © 2026 Schwarzemona All rights reserved.
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ToolExtras } from "../..";

export interface GitCall {
  command: string;
  cwd?: string;
}

/** makeGitExtrasが返すmockのwriteFile/removeFileの記録 */
export interface GitWrite {
  uri: string;
  contents: string;
}

/** テスト内で使うgitリポジトリのローカルパス(プラットフォーム依存) */
export const REPO_PATH =
  process.platform === "win32" ? "D:\\repo" : path.join("/", "repo");
export const REPO_URI = pathToFileURL(REPO_PATH).href;
/** git rev-parse --absolute-git-dir の mock応答 */
export const REPO_GIT_DIR = `${REPO_PATH.replace(/\\/g, "/")}/.git`;

type GitScript = (command: string) => [string, string];

export function makeGitExtras(
  script: GitScript = () => ["", ""],
  options: {
    responses?: { [matcher: string]: [string, string] };
    workspaceDirs?: string[];
  } = {},
): { extras: ToolExtras; calls: GitCall[]; writes: GitWrite[] } {
  const calls: GitCall[] = [];
  const writes: GitWrite[] = [];
  const extras = {
    ide: {
      getWorkspaceDirs: async () => options.workspaceDirs ?? [REPO_URI],
      fileExists: async () => true,
      readFile: async () => "",
      getCurrentFile: async () => undefined,
      writeFile: async (uri: string, contents: string) => {
        writes.push({ uri, contents });
      },
      removeFile: async () => {
        // no-op: test の IDE stub は削除を記録しない
      },
      subprocess: async (command: string, cwd?: string) => {
        calls.push({ command, cwd });
        if (command.includes("rev-parse --absolute-git-dir")) {
          return [REPO_GIT_DIR, ""];
        }
        const response = Object.entries(options.responses ?? {}).find(
          ([matcher]) => command.includes(matcher),
        )?.[1];
        return response ?? script(command);
      },
    },
    config: { selectedModelByRole: { chat: null } },
  } as unknown as ToolExtras;

  return { extras, calls, writes };
}

export function gitCommands(calls: GitCall[]): string[] {
  return calls.map((call) => call.command);
}
