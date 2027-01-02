// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";

const runGitCommand = (args: string[], cwd: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    // First argument is the command, rest are arguments
    const gitProcess = spawn("git", args, {
      cwd,
    });
    let stdout = "";
    let stderr = "";

    gitProcess.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
    });

    gitProcess.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    gitProcess.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Git コマンドが失敗しました: ${stderr}`));
        return;
      }
      resolve(stdout);
    });
  });
};

type GitCommitOptions = {
  Depth?: number;
  LastXCommitsDepth?: number;
};

/**
 * Depth 系は「数値でなければエラー」という従来の検証を保つため、
 * コンストラクタでは絞り込まず、非数値は使用箇所で unknown として弾く。
 */
class GitCommitContextProvider extends BaseContextProvider<GitCommitOptions> {
  static description: ContextProviderDescription = {
    title: "commit",
    displayTitle: "コミット",
    description: "入力して検索",
    type: "submenu",
  };

  get deprecationMessage() {
    return "Git コミットのコンテキストプロバイダーは非推奨になりました。代わりに Git MCP (https://continue.dev/docker/mcp-git) の使用を検討してください。";
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const lastXCommitsDepth: unknown = this.options.LastXCommitsDepth ?? 10;
    if (typeof lastXCommitsDepth !== "number") {
      throw new Error("LastXCommitsDepth は数値である必要があります");
    }
    const topLevelDir = fileURLToPath((await extras.ide.getWorkspaceDirs())[0]);

    try {
      if (query.includes("last ")) {
        const content = await runGitCommand(
          [
            "--no-pager",
            "log",
            '--pretty=format:"%H,%h,%an,%ae,%ad,%P,%s,%b"',
            "-p",
            "-n",
            lastXCommitsDepth.toString(),
          ],
          topLevelDir,
        );
        return [
          {
            name: query,
            description: query,
            content,
          },
        ];
      }
      const content = await runGitCommand(
        [
          "--no-pager",
          "show",
          '--pretty=format:"%H,%h,%an,%ae,%ad,%P,%s,%b"',
          query,
        ],
        topLevelDir,
      );
      return [
        {
          name: query,
          description: `commit ${query}`,
          content,
        },
      ];
    } catch (_err) {
      return [];
    }
  }

  async loadSubmenuItems(
    args: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    const depth: unknown = this.options.Depth ?? 50;
    const lastXCommitsDepth: unknown = this.options.LastXCommitsDepth ?? 10;

    if (typeof depth !== "number") {
      throw new Error("Depth は数値である必要があります");
    }
    if (typeof lastXCommitsDepth !== "number") {
      throw new Error("LastXCommitsDepth は数値である必要があります");
    }

    const topLevelDir = fileURLToPath((await args.ide.getWorkspaceDirs())[0]);
    try {
      const gitResult = await runGitCommand(
        [
          "--no-pager",
          "log",
          '--pretty=format:"%H%x00%s"',
          `-n`,
          depth.toString(),
        ],
        topLevelDir,
      );
      const recentCommits = [
        {
          id: `last ${lastXCommitsDepth} commits`,
          title: `最近の ${lastXCommitsDepth} 件のコミット`,
          description: "最近のコミット",
        },
      ];
      const allCommits = gitResult
        .trim()
        .split("\n")
        .map((line) => {
          let [hash, message] = line.split("\0");
          hash = hash.replace(/"/g, "");
          message = message.replace(/"/g, "");
          return {
            id: hash,
            title: message,
            description: hash,
          };
        });
      return recentCommits.concat(allCommits);
    } catch (_err) {
      //could be nice to toast the error eg. not a git repo or git is not installed
      return [];
    }
  }
}

export default GitCommitContextProvider;
