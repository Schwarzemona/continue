import path from "node:path";
import { pathToFileURL } from "node:url";
import { ToolExtras } from "../..";

export interface GitCall {
  command: string;
  cwd?: string;
}

/** テスト内で使うgitリポジトリのローカルパス(プラットフォーム依存) */
export const REPO_PATH =
  process.platform === "win32" ? "D:\\repo" : path.join("/", "repo");
export const REPO_URI = pathToFileURL(REPO_PATH).href;

type GitScript = (command: string) => [string, string];

export function makeGitExtras(
  script: GitScript = () => ["", ""],
  options: {
    responses?: { [matcher: string]: [string, string] };
    workspaceDirs?: string[];
  } = {},
): { extras: ToolExtras; calls: GitCall[] } {
  const calls: GitCall[] = [];
  const extras = {
    ide: {
      getWorkspaceDirs: async () => options.workspaceDirs ?? [REPO_URI],
      fileExists: async () => true,
      readFile: async () => "",
      getCurrentFile: async () => undefined,
      subprocess: async (command: string, cwd?: string) => {
        calls.push({ command, cwd });
        const response = Object.entries(options.responses ?? {}).find(
          ([matcher]) => command.includes(matcher),
        )?.[1];
        return response ?? script(command);
      },
    },
    config: { selectedModelByRole: { chat: null } },
  } as unknown as ToolExtras;

  return { extras, calls };
}

export function gitCommands(calls: GitCall[]): string[] {
  return calls.map((call) => call.command);
}
