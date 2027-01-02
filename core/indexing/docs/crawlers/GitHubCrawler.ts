// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { URL } from "node:url";

import { Octokit } from "@octokit/rest";

import type { PageData } from "./DocsCrawler";

class GitHubCrawler {
  private readonly markdownRegex = new RegExp(/\.(md|mdx)$/);
  private readonly octokit: Octokit;
  private readonly FILES_TO_SKIP = [/TEMPLATE\.md$/, /template\.md$/];

  constructor(
    private readonly startUrl: URL,
    private readonly githubToken: string | undefined,
  ) {
    this.octokit = new Octokit({ auth: this.githubToken });
  }

  async *crawl(): AsyncGenerator<PageData> {
    console.debug(
      `[${
        (this.constructor as { name: string }).name
      }] Crawling GitHub repo: ${this.startUrl.toString()}`,
    );
    const pathParts = this.startUrl.pathname.split("/");
    const owner = pathParts.at(1);
    const repo = pathParts.at(2);
    if (
      owner === undefined ||
      owner === "" ||
      repo === undefined ||
      repo === ""
    ) {
      throw new Error(
        `GitHub リポジトリ URL から owner/repo を取得できません: ${this.startUrl.toString()}`,
      );
    }
    const branch = await this.getGithubRepoDefaultBranch(owner, repo);

    const paths = await this.getGitHubRepoPaths(owner, repo, branch);

    // paths は string[] の同期配列
    for (const path of paths) {
      if (this.FILES_TO_SKIP.some((skip) => skip.test(path))) {
        continue;
      }
      const content = await this.getGithubRepoFileContent(path, owner, repo);

      const fullUrl = new URL(this.startUrl.toString());
      fullUrl.pathname += `/tree/${branch}/${path}`;
      yield { path, url: fullUrl.toString(), content: content ?? "" };
    }
  }

  private async getGithubRepoDefaultBranch(
    owner: string,
    repo: string,
  ): Promise<string> {
    const repoInfo = await this.octokit.repos.get({ owner, repo });
    return repoInfo.data.default_branch;
  }

  private async getGitHubRepoPaths(
    owner: string,
    repo: string,
    branch: string,
  ) {
    const tree = await this.octokit.request(
      "GET /repos/{owner}/{repo}/git/trees/{tree_sha}",
      {
        owner,
        repo,
        tree_sha: branch,
        headers: { "X-GitHub-Api-Version": "2022-11-28" },
        recursive: "true",
      },
    );

    // Octokit の tree 応答は外部 API 由来。path が文字列の blob だけに絞る。
    return tree.data.tree
      .filter(
        (file): file is typeof file & { path: string } =>
          file.type === "blob" &&
          typeof file.path === "string" &&
          this.markdownRegex.test(file.path),
      )
      .map((file) => file.path);
  }

  private async getGithubRepoFileContent(
    path: string,
    owner: string,
    repo: string,
  ) {
    try {
      const response = await this.octokit.repos.getContent({
        owner,
        repo,
        path,
        headers: { Accept: "application/vnd.github.raw+json" },
      });
      // raw 応答を期待するが、Accept が効かないとオブジェクトが返る。
      // 文字列でなければ取得失敗として扱う（型だけ string と偽らない）。
      const data: unknown = response.data;
      return typeof data === "string" ? data : null;
    } catch (error) {
      console.debug("Error fetching file contents:", error);
      return null;
    }
  }
}

export default GitHubCrawler;
