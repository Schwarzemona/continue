// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";
import {
  asFetchResponse,
  asRecord,
  isRecord,
  numberValue,
  stringValue,
} from "../unknownValue.js";

type GreptileOptions = {
  GreptileToken?: string;
  GithubToken?: string;
};

class GreptileContextProvider extends BaseContextProvider<GreptileOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      GreptileToken: stringValue(record.GreptileToken),
      GithubToken: stringValue(record.GithubToken),
    });
  }

  static description: ContextProviderDescription = {
    title: "greptile",
    displayTitle: "Greptile",
    description: "Greptile にクエリを送信します",
    type: "query",
  };

  get deprecationMessage() {
    return "Greptile コンテキストプロバイダーは非推奨となりました。将来のバージョンで削除される予定です。Greptile のクエリを解決するには、greptile.com/docs/code-review-bot/auto-resolve-with-mcp のドキュメントを参照してください。";
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const greptileToken = this.getGreptileToken();
    if (greptileToken === undefined || greptileToken === "") {
      throw new Error("Greptile トークンが見つかりません。");
    }

    const githubToken = this.getGithubToken();
    if (githubToken === undefined || githubToken === "") {
      throw new Error("GitHub トークンが見つかりません。");
    }

    const absPath = await this.getWorkspaceDir(extras);
    if (absPath === null || absPath === "") {
      throw new Error("ワークスペースディレクトリの特定に失敗しました。");
    }

    const remoteUrl = getRemoteUrl(absPath);
    const repoName = extractRepoName(remoteUrl);
    const branch = getCurrentBranch(absPath);
    const remoteType = getRemoteType(remoteUrl);

    if (!remoteType) {
      throw new Error("リモートタイプの特定に失敗しました。");
    }

    const options = {
      method: "POST",
      headers: {
        Authorization: `Bearer ${greptileToken}`,
        "X-GitHub-Token": githubToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [{ id: "<string>", content: query, role: "user" }],
        repositories: [
          {
            remote: remoteType,
            branch,
            repository: repoName,
          },
        ],
        sessionId:
          extras.config.userToken !== undefined &&
          extras.config.userToken !== ""
            ? extras.config.userToken
            : "default-session",
        stream: false,
        genius: true,
      }),
    };

    try {
      const response = asFetchResponse(
        await extras.fetch("https://api.greptile.com/v2/query", options),
      );
      const rawText = await response.text();

      // Check for HTTP errors
      if (!response.ok) {
        throw new Error(
          `HTTP エラーが発生しました！ステータス: ${response.status}`,
        );
      }

      // Parse the response as JSON
      try {
        const json: unknown = JSON.parse(rawText);
        if (!isRecord(json) || !Array.isArray(json.sources)) {
          throw new Error("Greptile の応答に sources がありません");
        }
        return json.sources.filter(isRecord).map((source) => {
          const filepath = stringValue(source.filepath) ?? "";
          return {
            description: filepath,
            content: `ファイル: ${filepath}\n行: ${numberValue(source.linestart) ?? ""}-${numberValue(source.lineend) ?? ""}\n\n${stringValue(source.summary) ?? ""}`,
            name: (filepath.split("/").pop() ?? "").split("\\").pop() ?? "",
          };
        });
      } catch (jsonError) {
        throw new Error(
          `Greptile のレスポンスの解析に失敗しました:\n${rawText}`,
          { cause: jsonError },
        );
      }
    } catch (error) {
      console.error("Error getting context items from Greptile:", error);
      throw new Error(
        "Greptile からコンテキスト項目を取得する際にエラーが発生しました",
        { cause: error },
      );
    }
  }

  private getGreptileToken(): string | undefined {
    const token = this.options.GreptileToken;
    return token !== undefined && token !== ""
      ? token
      : process.env.GREPTILE_AUTH_TOKEN;
  }

  private getGithubToken(): string | undefined {
    const token = this.options.GithubToken;
    return token !== undefined && token !== ""
      ? token
      : process.env.GITHUB_TOKEN;
  }

  private async getWorkspaceDir(
    extras: ContextProviderExtras,
  ): Promise<string | null> {
    try {
      const workspaceDirs = await extras.ide.getWorkspaceDirs();
      if (workspaceDirs.length > 0) {
        return workspaceDirs[0];
      }
      console.warn(
        "extras.ide.getWorkspaceDirs() returned undefined or empty array.",
      );
    } catch (_err) {
      console.warn(
        "Failed to get workspace directories from extras.ide.getWorkspaceDirs():",
      );
    }

    // Fallback to using Git commands
    try {
      const currentDir = process.cwd();
      if (this.isGitRepository(currentDir)) {
        const workspaceDir = execSync("git rev-parse --show-toplevel")
          .toString()
          .trim();
        return workspaceDir;
      }
      console.warn(`Current directory is not a Git repository: ${currentDir}`);
      return null;
    } catch (_err) {
      console.warn("Failed to get workspace directory using Git commands: ");
      return null;
    }
  }

  private isGitRepository(dir: string): boolean {
    try {
      const gitDir = path.join(dir, ".git");
      return fs.existsSync(gitDir);
    } catch (_err) {
      console.warn("Failed to check if directory is a Git repository:");
      return false;
    }
  }
}

// Helper functions
function getRemoteUrl(absPath: string): string {
  try {
    const remote = execSync(`git -C ${absPath} remote get-url origin`)
      .toString()
      .trim();
    return remote;
  } catch (_err) {
    console.warn("Failed to get remote URL");
    return "";
  }
}

function getCurrentBranch(absPath: string): string {
  try {
    const branch = execSync(`git -C ${absPath} rev-parse --abbrev-ref HEAD`)
      .toString()
      .trim();
    return branch;
  } catch (_err) {
    console.warn("Failed to get current branch");
    return "master"; // Default to 'master' if the current branch cannot be determined
  }
}

function extractRepoName(remote: string): string {
  if (remote.startsWith("http://") || remote.startsWith("https://")) {
    const parts = remote.split("/");
    if (parts.length >= 2) {
      return `${parts[parts.length - 2]}/${parts[parts.length - 1].replace(
        ".git",
        "",
      )}`;
    }
  } else if (remote.startsWith("git@")) {
    const parts = remote.split(":");
    if (parts.length >= 2) {
      return parts[1].replace(".git", "");
    }
  }
  return "";
}

function getRemoteType(remote: string): string {
  if (remote.includes("github.com")) {
    return "github";
  } else if (remote.includes("gitlab.com")) {
    return "gitlab";
  } else if (remote.includes("azure.com")) {
    return "azure";
  }
  return "";
}

export default GreptileContextProvider;
