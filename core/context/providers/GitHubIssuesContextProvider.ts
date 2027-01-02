// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";

class GitHubIssuesContextProvider extends BaseContextProvider {
  static description: ContextProviderDescription = {
    title: "issue",
    displayTitle: "GitHub Issues",
    description: "GitHub Issue を参照",
    type: "submenu",
  };

  get deprecationMessage() {
    return "GitHub Issues コンテキストプロバイダーは非推奨になりました。代わりに GitHub MCP サーバー (https://continue.dev/anthropic/github-mcp) の使用を検討してください。";
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const issueId = query;
    const { Octokit } = await import("@octokit/rest");

    const octokit = new Octokit({
      auth: this.options?.githubToken,
      baseUrl:
        typeof this.options?.domain === "string" && this.options.domain !== ""
          ? `https://${this.options.domain}/api/v3`
          : undefined,
      request: {
        fetch: extras.fetch,
      },
    });

    const { owner, repo, issue_number } = JSON.parse(issueId);

    const issue = await octokit.issues.get({
      owner,
      repo,
      issue_number,
    });

    let content = `# ${owner}/${repo} の GitHub Issue #${issue.data.number.toString()}`;

    const comments = await octokit.issues.listComments({
      owner,
      repo,
      issue_number,
    });

    const parts = [
      issue.data.body !== null && issue.data.body !== ""
        ? issue.data.body
        : "説明なし",
      ...comments.data.map((comment) => comment.body),
    ];
    content += `\n\n${parts.join("\n\n---\n\n")}`;

    return [
      {
        name: issue.data.title,
        content,
        description: `#${issue.data.number.toString()}`,
      },
    ];
  }

  async loadSubmenuItems(
    args: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    const { Octokit } = await import("@octokit/rest");

    const octokit = new Octokit({
      auth: this.options?.githubToken,
      request: {
        fetch: args.fetch,
      },
    });

    const allIssues = [];

    // `options.repos` が未設定のとき、optional chaining の結果 (undefined) を
    // for...of へ渡すと TypeError になる。未設定は「サブメニューなし」と扱う。
    for (const repo of this.options?.repos ?? []) {
      const issues = await octokit.issues.listForRepo({
        owner: repo.owner,
        repo: repo.repo,
        state:
          typeof repo.type === "string" && repo.type !== ""
            ? repo.type
            : "open",
      });
      allIssues.push(
        ...issues.data.map((issue) => ({
          title: issue.title,
          description: `#${issue.number.toString()}`,
          id: JSON.stringify({
            owner: repo.owner,
            repo: repo.repo,
            issue_number: issue.number,
          }),
        })),
      );
    }

    return allIssues;
  }
}

export default GitHubIssuesContextProvider;
