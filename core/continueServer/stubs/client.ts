// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ArtifactType,
  EmbeddingsCacheResponse,
  IContinueServerClient,
} from "../interface.js";

export class ContinueServerClient implements IContinueServerClient {
  url: URL | undefined;

  constructor(
    serverUrl: string | undefined,
    private readonly userToken: string | undefined,
  ) {
    try {
      this.url =
        typeof serverUrl !== "string" || serverUrl === ""
          ? undefined
          : new URL(serverUrl.endsWith("/") ? serverUrl : `${serverUrl}/`);
    } catch (e) {
      console.warn("Invalid Continue server url", e);
      this.url = undefined;
    }
  }

  getUserToken(): string | undefined {
    return this.userToken;
  }

  get connected(): boolean {
    return this.url !== undefined && this.userToken !== undefined;
  }

  public async getConfig(): Promise<{ configJson: string }> {
    // userToken は同期プロパティ（string | undefined）
    const userToken = this.userToken;
    const response = await fetch(new URL("sync", this.url).href, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${userToken}`,
      },
    });
    if (!response.ok) {
      throw new Error(
        `リモート設定の同期に失敗しました (HTTP ${response.status}): ${response.statusText}`,
      );
    }
    const data: unknown = await response.json();
    if (
      typeof data !== "object" ||
      data === null ||
      !("configJson" in data) ||
      typeof data.configJson !== "string"
    ) {
      throw new Error("リモート設定の応答形式が不正です");
    }
    return { configJson: data.configJson };
  }

  public async getFromIndexCache<T extends ArtifactType>(
    keys: string[],
    artifactId: T,
    repoName: string | undefined,
  ): Promise<EmbeddingsCacheResponse<T>> {
    if (repoName === undefined) {
      console.warn(
        "No repo name provided to getFromIndexCache, this may cause no results to be returned.",
      );
    }

    if (keys.length === 0) {
      return {
        files: {},
      };
    }
    const url = new URL("indexing/cache", this.url);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.userToken}`,
        },
        body: JSON.stringify({
          keys,
          artifactId,
          repo: repoName ?? "NONE",
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        console.warn(
          `Failed to retrieve from remote cache (HTTP ${response.status}): ${text}`,
        );
        return {
          files: {},
        };
      }
      const data: unknown = await response.json();
      if (
        typeof data !== "object" ||
        data === null ||
        !("files" in data) ||
        typeof data.files !== "object" ||
        data.files === null
      ) {
        console.warn("Invalid response from remote cache", data);
        return { files: {} };
      }
      // files の中身までは検証しない（サーバー応答の境界として型を付ける）。
      return data as EmbeddingsCacheResponse<T>;
    } catch (e) {
      console.warn("Failed to retrieve from remote cache", e);
      return {
        files: {},
      };
    }
  }
}
