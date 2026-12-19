// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { DatabaseConnection } from "./refreshIndex.js";
import { SqliteDb } from "./refreshIndex.js";
import type { MarkCompleteCallback, RefreshIndexResults } from "./types.js";
import { IndexResultType, type CodebaseIndex } from "./types.js";

import type { IndexTag, IndexingProgressUpdate } from "../index.js";

/**
 * This is a CodebaseIndex used for testing which files get indexed.
 * It maintains a SQLite database of all file/tag pairs
 */
export class TestCodebaseIndex implements CodebaseIndex {
  relativeExpectedTime = 0.1;
  artifactId = "__test__";

  private static async _createTables(db: DatabaseConnection) {
    await db.exec(`CREATE TABLE IF NOT EXISTS test_index (
        id INTEGER PRIMARY KEY,
        path TEXT NOT NULL,
        branch TEXT NOT NULL,
        directory TEXT NOT NULL
    )`);
  }

  async *update(
    tag: IndexTag,
    results: RefreshIndexResults,
    markComplete: MarkCompleteCallback,
    repoName: string | undefined,
  ): AsyncGenerator<IndexingProgressUpdate, unknown, unknown> {
    const db = await SqliteDb.get();
    await TestCodebaseIndex._createTables(db);

    for (const item of [...results.compute, ...results.addTag]) {
      await db.run(
        "INSERT INTO test_index (path, branch, directory) VALUES (?, ?, ?)",
        [item.path, tag.branch, tag.directory],
      );
    }

    for (const item of [...results.del, ...results.removeTag]) {
      await db.run(
        "DELETE FROM test_index WHERE path = ? AND branch = ? AND directory = ?",
        [item.path, tag.branch, tag.directory],
      );
    }

    await markComplete(results.compute, IndexResultType.Compute);
    await markComplete(results.addTag, IndexResultType.AddTag);
    await markComplete(results.del, IndexResultType.Delete);
    await markComplete(results.removeTag, IndexResultType.RemoveTag);
    // 進捗を yield しないテスト用 index
    yield* [];
  }

  async getIndexedFilesForTags(tags: IndexTag[]): Promise<string[]> {
    const db = await SqliteDb.get();
    await TestCodebaseIndex._createTables(db);

    const rows = await db.all(
      `SELECT path FROM test_index WHERE (branch, directory) IN (VALUES ${tags
        .map(() => "(?, ?)")
        .join(", ")})`,
      tags.flatMap((tag) => [tag.branch, tag.directory]),
    );

    return rows.map((row: { path: string }) => row.path);
  }

  async clearDatabase(): Promise<void> {
    const db = await SqliteDb.get();
    await TestCodebaseIndex._createTables(db);
    await db.run("DELETE FROM test_index");
  }
}
