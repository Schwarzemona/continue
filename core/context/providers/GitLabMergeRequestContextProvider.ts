// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { AxiosInstance } from "axios";
import { AxiosError } from "axios";

import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";
import { asRecord, booleanValue, stringValue } from "../unknownValue.js";

interface RemoteBranchInfo {
  branch: string | null;
  project: string | null;
}

interface GitLabUser {
  id: number;
  username: string;
  name: string;
  state: "active";
  locked: boolean;
  avatar_url: string;
  web_url: string;
}

interface GitLabMergeRequest {
  iid: number;
  project_id: number;
  title: string;
  // GitLab API では未入力時に null が返る
  description: string | null;
}

interface GitLabComment {
  type: null | "DiffNote";
  resolvable: boolean;
  resolved?: boolean;
  body: string;
  created_at: string;
  author: GitLabUser;
  position?: {
    new_path: string;
    new_line: number;
    head_sha: string;
    line_range: {
      start: {
        line_code: string;
        type: "new";
        old_line: null;
        new_line: number;
      };
      end: {
        line_code: string;
        type: "new";
        old_line: null;
        new_line: number;
      };
    };
  };
}

const trimFirstElement = (args: string[]): string => {
  return args[0].trim();
};

const getSubprocess = async (extras: ContextProviderExtras) => {
  const workingDir = await extras.ide.getWorkspaceDirs().then(trimFirstElement);

  return (command: string) =>
    extras.ide.subprocess(command, workingDir).then(trimFirstElement);
};

type GitLabOptions = {
  domain?: string;
  token?: string;
  filterComments?: boolean;
};

class GitLabMergeRequestContextProvider extends BaseContextProvider<GitLabOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      domain: stringValue(record.domain),
      token: stringValue(record.token),
      filterComments: booleanValue(record.filterComments),
    });
  }

  static description: ContextProviderDescription = {
    title: "gitlab-mr",
    displayTitle: "GitLab マージリクエスト",
    description: "GitLab マージリクエスト内のコメントを参照",
    type: "normal",
  };

  get deprecationMessage() {
    return "GitLab マージリクエスト コンテキストプロバイダーは非推奨になりました。代わりに GitLab MCP (https://continue.dev/docker/mcp-gitlab) の使用を検討してください。";
  }

  private async getApi(): Promise<AxiosInstance> {
    const { default: Axios } = await import("axios");

    const domain = this.options.domain ?? "gitlab.com";
    const token = this.options.token;

    if (token === undefined || token === "") {
      throw new Error("GitLab プライベートトークンが必要です！");
    }

    return Axios.create({
      baseURL: `https://${domain}/api/v4`,
      headers: {
        "PRIVATE-TOKEN": token,
      },
    });
  }

  private async getRemoteBranchInfo(
    extras: ContextProviderExtras,
  ): Promise<RemoteBranchInfo> {
    const subprocess = await getSubprocess(extras);

    const branchName = await subprocess("git branch --show-current");

    const branchRemote = await subprocess(
      `git config branch.${branchName}.remote`,
    );

    const branchInfo = await subprocess("git branch -vv");

    const currentBranchInfo = branchInfo
      .split("\n")
      .find((line) => line.startsWith("*"));

    const remoteMatches = RegExp(
      `\\[${branchRemote}/(?<remote_branch>[^\\]]+)\\]`,
    ).exec(currentBranchInfo ?? "");

    console.dir({ remoteMatches });

    const remoteBranch = remoteMatches?.groups?.remote_branch ?? null;

    const remoteUrl = await subprocess(`git remote get-url ${branchRemote}`);

    let urlMatches: RegExpExecArray | null;
    if (/https?.*/.test(remoteUrl)) {
      const pathname = new URL(remoteUrl).pathname;
      urlMatches = /\/(?<projectPath>.*?)(?:(?=\.git)|$)/.exec(pathname);
    } else {
      // ssh
      urlMatches = /:(?<projectPath>.*).git/.exec(remoteUrl);
    }

    const project = urlMatches?.groups?.projectPath ?? null;

    return {
      branch: remoteBranch,
      project,
    };
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const { branch, project } = await this.getRemoteBranchInfo(extras);

    const api = await this.getApi();

    const result = [] as ContextItem[];

    try {
      if (project === null || project === "") {
        throw new Error("GitLab のプロジェクトを特定できませんでした");
      }
      const mergeRequests = await api
        .get<GitLabMergeRequest[]>(
          `/projects/${encodeURIComponent(project)}/merge_requests`,
          {
            params: {
              source_branch: branch,
              state: "opened",
            },
          },
        )
        .then((x) => x.data);

      const subprocess = await getSubprocess(extras);

      for (const mergeRequest of mergeRequests) {
        const parts = [
          `# GitLab マージリクエスト\ntitle: "${
            mergeRequest.title
          }"\ndescription: "${mergeRequest.description ?? "なし"}"`,
          "## コメント",
        ];

        const comments = await api.get<GitLabComment[]>(
          `/projects/${mergeRequest.project_id}/merge_requests/${mergeRequest.iid}/notes`,
          {
            params: {
              sort: "asc",
              order_by: "created_at",
            },
          },
        );

        const filteredComments = comments.data.filter(
          (x) => x.type === "DiffNote",
        );

        const locations: Record<string, GitLabComment[] | undefined> = {};

        for (const comment of filteredComments) {
          const filename = comment.position?.new_path ?? "general";

          let locationComments = locations[filename];
          if (locationComments === undefined) {
            locationComments = [];
            locations[filename] = locationComments;
          }

          locationComments.push(comment);
        }

        if (
          extras.selectedCode.length > 0 &&
          this.options.filterComments === true
        ) {
          const toRemove = Object.keys(locations).filter(
            (filename) =>
              !extras.selectedCode.find((selection) =>
                selection.filepath.endsWith(filename),
              ) && filename !== "general",
          );
          for (const filepath of toRemove) {
            delete locations[filepath];
          }
        }

        const commentFormatter = async (comment: GitLabComment) => {
          const commentLabel = comment.body.includes("```suggestion")
            ? "コードの提案"
            : "コメント";
          // 外側の `result`（ContextItem の配列）と区別するため、commentBlock と命名する。
          let commentBlock = `#### ${commentLabel}\nauthor: "${
            comment.author.name
          }"\ndate: "${comment.created_at}"\nresolved: ${
            comment.resolved === true ? "はい" : "いいえ"
          }`;

          if (
            comment.position?.new_line !== undefined &&
            comment.position.new_line !== 0 &&
            !Number.isNaN(comment.position.new_line)
          ) {
            commentBlock += `\nline: ${comment.position.new_line}`;

            if (comment.position.head_sha) {
              const sourceLines = await subprocess(
                `git show ${comment.position.head_sha}:${comment.position.new_path}`,
              )
                .then((stdout) => stdout.split("\n"))
                .catch((_ex) => []);

              const line =
                comment.position.new_line <= sourceLines.length
                  ? sourceLines[comment.position.new_line - 1]
                  : null;

              if (line !== null && line !== "") {
                commentBlock += `\nsource: \`${line}\``;
              }
            }
          }

          commentBlock += `\n\n${comment.body}`;

          return commentBlock;
        };

        for (const [filename, locationComments] of Object.entries(locations)) {
          if (locationComments === undefined) {
            continue;
          }
          if (filename === "general") {
            parts.push("### General");
          } else {
            parts.push(`### File ${filename}`);
            locationComments.sort(
              (a, b) =>
                (a.position?.new_line ?? 0) - (b.position?.new_line ?? 0),
            );
          }

          const commentSections = await Promise.all(
            locationComments.map(commentFormatter),
          );
          parts.push(...commentSections);
        }

        const content = parts.join("\n\n");

        result.push({
          name: mergeRequest.title,
          content,
          description: "このブランチのマージリクエストからのコメント",
        });
      }
    } catch (ex) {
      let content =
        "# GitLab マージリクエスト\n\nマージリクエストの取得中にエラーが発生しました。 ";
      if (ex instanceof AxiosError) {
        if (ex.response) {
          const responseData: unknown = ex.response.data;
          const dataMessage =
            typeof responseData === "object" && responseData !== null
              ? (responseData as { message?: unknown }).message
              : undefined;
          const errorMessage =
            responseData !== null &&
            responseData !== undefined &&
            responseData !== "" &&
            responseData !== false &&
            responseData !== 0
              ? typeof dataMessage === "string" ||
                typeof dataMessage === "number" ||
                typeof dataMessage === "boolean"
                ? String(dataMessage)
                : JSON.stringify(responseData)
              : `${ex.response.status}: ${ex.response.statusText}`;
          content += `GitLab エラー: ${errorMessage}`;
        } else {
          content += `GitLab リクエストエラー ${ex.request}`;
        }
      } else {
        // @ts-expect-error: ex is unknown
        content += `不明なエラー: ${ex.message ?? JSON.stringify(ex)}`;
      }

      result.push({
        name: "GitLab マージリクエスト",
        content,
        description:
          "このブランチのマージリクエストの取得中にエラーが発生しました。",
      });
    }

    return result;
  }
}

export default GitLabMergeRequestContextProvider;
