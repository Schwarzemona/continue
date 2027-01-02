// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
  RequestOptions,
} from "../../../index.js";
import { getErrorMessage } from "../../../util/errors";
import { BaseContextProvider } from "../../index.js";
import {
  asRecord,
  isRecord,
  numberValue,
  stringValue,
} from "../../unknownValue.js";

import { JiraClient } from "./JiraClient.js";

type JiraOptions = {
  domain?: string;
  email?: string;
  token?: string;
  issueQuery?: string;
  apiVersion?: string;
  requestOptions?: RequestOptions;
  maxResults?: string;
};

class JiraIssuesContextProvider extends BaseContextProvider<JiraOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    const maxResultsNumber = numberValue(record.maxResults);
    super({
      ...record,
      domain: stringValue(record.domain),
      email: stringValue(record.email),
      token: stringValue(record.token),
      issueQuery: stringValue(record.issueQuery),
      apiVersion:
        stringValue(record.apiVersion) ??
        (numberValue(record.apiVersion) !== undefined
          ? String(numberValue(record.apiVersion))
          : undefined),
      requestOptions: isRecord(record.requestOptions)
        ? (record.requestOptions as RequestOptions)
        : undefined,
      maxResults:
        stringValue(record.maxResults) ??
        (maxResultsNumber !== undefined ? String(maxResultsNumber) : undefined),
    });
  }

  static description: ContextProviderDescription = {
    title: "jira",
    displayTitle: "Jira Issues",
    description: "Jira Issue を参照",
    type: "submenu",
  };

  get deprecationMessage() {
    return "Jira Issues コンテキストプロバイダーは非推奨になりました。代わりに公式の Atlassian MCP サーバー atlassian.com/platform/remote-mcp-server の使用を検討してください。";
  }

  private getApi() {
    return new JiraClient({
      domain: this.options.domain ?? "",
      username: this.options.email ?? "",
      password: this.options.token ?? "",
      issueQuery: this.options.issueQuery,
      apiVersion: this.options.apiVersion,
      requestOptions: this.options.requestOptions,
      maxResults: this.options.maxResults,
    });
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const api = this.getApi();
    const issue = await api.issue(query, extras.fetch);

    const parts = [
      `# Jira Issue ${issue.key}: ${issue.summary}`,
      "## 説明",
      issue.description ?? "説明なし",
    ];

    if (issue.comments.length > 0) {
      parts.push("## コメント");

      parts.push(
        ...issue.comments.map((comment) => {
          return `### ${comment.author.displayName} on ${comment.created}\n\n${comment.body}`;
        }),
      );
    }

    const content = parts.join("\n\n");

    return [
      {
        name: `${issue.key}: ${issue.summary}`,
        content,
        description: issue.key,
      },
    ];
  }

  async loadSubmenuItems(
    args: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    // getApi は同期で JiraClient を返す
    const api = this.getApi();

    try {
      const issues = await api.listIssues(args.fetch);

      return issues.map((issue) => ({
        id: issue.id,
        title: `${issue.key}: ${issue.summary}`,
        description: "",
      }));
    } catch (ex) {
      console.error(`Unable to get jira tickets: ${getErrorMessage(ex)}`);
      return [];
    }
  }
}

export default JiraIssuesContextProvider;
