// @ts-expect-error: adf-to-md has no type declarations
// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import adf2md from "adf-to-md";

import type { RequestOptions } from "../../../";
import { isRecord, stringValue } from "../../unknownValue.js";

/**
 * adf-to-md は型宣言がなく、validate() は検証のみで戻り値を持たない。
 * Markdown 化は convert() が { result } を返す（従来 validate().result と
 * 書かれており、ADF 形式の説明・コメントで例外になる潜在バグだった）。
 */
const adfConverter: unknown = adf2md;

function convertAdfToMarkdown(adf: unknown): string {
  if (!isRecord(adfConverter) || typeof adfConverter.convert !== "function") {
    throw new Error("adf-to-md の convert() が見つかりません");
  }
  const converted: unknown = Reflect.apply(adfConverter.convert, adfConverter, [
    adf,
  ]);
  if (!isRecord(converted) || typeof converted.result !== "string") {
    throw new Error("adf-to-md の変換結果が想定した形ではありません");
  }
  return converted.result;
}

function adfOrStringToMarkdown(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (isRecord(value)) {
    return convertAdfToMarkdown(value);
  }
  return "";
}

interface JiraClientOptions {
  domain: string;
  username: string;
  password: string;
  issueQuery?: string;
  apiVersion?: string;
  maxResults?: string;
  requestOptions?: RequestOptions;
}

interface QueryResult {
  id: string;
  key: string;
  summary: string;
}

export interface Comment {
  created: string;
  updated: string;
  author: {
    emailAddress: string;
    displayName: string;
  };
  body: string;
}

export interface Issue {
  key: string;
  summary: string;
  description?: string;
  comments: Comment[];
}

export class JiraClient {
  private readonly options: Required<JiraClientOptions>;
  private readonly baseUrl: string;
  private readonly authHeader;
  constructor(options: JiraClientOptions) {
    this.options = {
      ...options,
      // 呼び出し側が明示的に undefined を渡しても既定値が残るようにする
      issueQuery:
        options.issueQuery ??
        "assignee = currentUser() AND resolution = Unresolved order by updated DESC",
      apiVersion: options.apiVersion ?? "3",
      requestOptions: options.requestOptions ?? {},
      maxResults: options.maxResults ?? "50",
    };
    this.baseUrl = `https://${this.options.domain}/rest/api/${this.options.apiVersion}`;
    this.authHeader = this.options.username
      ? {
          Authorization: `Basic ${btoa(
            `${this.options.username}:${this.options.password}`,
          )}`,
        }
      : {
          Authorization: `Bearer ${this.options.password}`,
        };
  }

  async issue(
    issueId: string,
    customFetch: (url: string | URL, init?: RequestInit) => Promise<Response>,
  ): Promise<Issue> {
    const response = await customFetch(
      new URL(
        `${this.baseUrl}/issue/${issueId}?fields=description,comment,summary`,
      ),
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...this.authHeader,
        },
      },
    );

    const issue: unknown = await response.json();
    if (!isRecord(issue) || !isRecord(issue.fields)) {
      throw new Error("Jira API の応答が想定した形ではありません");
    }
    const fields = issue.fields;

    const commentField = isRecord(fields.comment) ? fields.comment : undefined;
    const rawComments = Array.isArray(commentField?.comments)
      ? commentField.comments
      : [];
    const comments: Comment[] = rawComments.filter(isRecord).map((comment) => {
      const author = isRecord(comment.author) ? comment.author : {};
      return {
        body: adfOrStringToMarkdown(comment.body),
        author: {
          emailAddress: stringValue(author.emailAddress) ?? "",
          displayName: stringValue(author.displayName) ?? "",
        },
        created: stringValue(comment.created) ?? "",
        updated: stringValue(comment.updated) ?? "",
      };
    });

    return {
      key: stringValue(issue.key) ?? "",
      summary: stringValue(fields.summary) ?? "",
      description: adfOrStringToMarkdown(fields.description),
      comments,
    };
  }

  async listIssues(
    customFetch: (url: string | URL, init?: RequestInit) => Promise<Response>,
  ): Promise<QueryResult[]> {
    const response = await customFetch(
      new URL(
        `${this.baseUrl}/search?fields=summary&jql=${this.options.issueQuery}&maxResults=${this.options.maxResults}`,
      ),
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...this.authHeader,
        },
      },
    );

    if (response.status === 500) {
      const text = await response.text();
      console.warn(
        "Unable to get Jira tickets. You may need to set 'apiVersion': 2 in your config.json. See full documentation here: https://docs.continue.dev/customize/context-providers#jira-datacenter-support\n\n",
        text,
      );
      return Promise.resolve([]);
    } else if (response.status !== 200) {
      const text = await response.text();
      console.warn("Unable to get Jira tickets: ", text);
      return Promise.resolve([]);
    }

    const data: unknown = await response.json();
    if (!isRecord(data) || !Array.isArray(data.issues)) {
      return [];
    }
    return data.issues.filter(isRecord).map((issue) => {
      const fields = isRecord(issue.fields) ? issue.fields : {};
      return {
        id:
          stringValue(issue.id) ??
          (typeof issue.id === "number" ? String(issue.id) : ""),
        key: stringValue(issue.key) ?? "",
        summary: stringValue(fields.summary) ?? "",
      };
    });
  }
}
