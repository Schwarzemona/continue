// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { IDE } from "../..";

type GetDiffFn = () => Promise<string[]>;

export class GitDiffCache {
  private static instance: GitDiffCache | null = null;
  private cachedDiff: string[] | undefined = undefined;
  private lastFetchTime = 0;
  private pendingRequest: Promise<string[]> | null = null;
  private getDiffFn: GetDiffFn;
  private cacheTimeMs: number;

  private constructor(getDiffFn: GetDiffFn, cacheTimeSeconds = 60) {
    this.getDiffFn = getDiffFn;
    this.cacheTimeMs = cacheTimeSeconds * 1000;
  }

  public static getInstance(
    getDiffFn: GetDiffFn,
    cacheTimeSeconds?: number,
  ): GitDiffCache {
    if (!GitDiffCache.instance) {
      GitDiffCache.instance = new GitDiffCache(getDiffFn, cacheTimeSeconds);
    }
    return GitDiffCache.instance;
  }

  private async getDiffPromise(): Promise<string[]> {
    try {
      const diff = await this.getDiffFn();
      this.cachedDiff = diff;
      this.lastFetchTime = Date.now();
      return this.cachedDiff;
    } catch (e) {
      console.error("Error fetching git diff:", e);
      return [];
    } finally {
      this.pendingRequest = null;
    }
  }

  public async get(): Promise<string[]> {
    if (
      this.cachedDiff !== undefined &&
      Date.now() - this.lastFetchTime < this.cacheTimeMs
    ) {
      return this.cachedDiff;
    }

    // If there's already a request in progress, return that instead of starting a new one
    if (this.pendingRequest) {
      return this.pendingRequest;
    }

    this.pendingRequest = this.getDiffPromise();
    return this.pendingRequest;
  }

  public invalidate(): void {
    this.cachedDiff = undefined;
    this.pendingRequest = null;
  }
}

// factory to make diff cache more testable
// クラス内の引数・フィールド `getDiffFn`（GetDiffFn の値）と区別するため、create 接頭辞を付ける。
export function createGetDiffFn(ide: IDE): GetDiffFn {
  return () => ide.getDiff(true);
}

export async function getDiffsFromCache(ide: IDE): Promise<string[]> {
  const diffCache = GitDiffCache.getInstance(createGetDiffFn(ide));
  return diffCache.get();
}
