// File name: refreshIndex.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import type { DatabaseConnection } from "./refreshIndex";
import { SqliteDb, truncateToLastNBytes } from "./refreshIndex";

describe("truncateToLastNBytes", () => {
  it("should return full string if maxBytes greater than string byte length", () => {
    const input = "Hello World";
    const result = truncateToLastNBytes(input, 100);
    expect(result).toBe("Hello World");
  });

  it("should truncate ASCII string correctly", () => {
    const input = "Hello World";
    const result = truncateToLastNBytes(input, 5);
    expect(result).toBe("World");
  });

  it("should handle empty string", () => {
    const input = "";
    const result = truncateToLastNBytes(input, 5);
    expect(result).toBe("");
  });

  it("should handle UTF-8 characters correctly", () => {
    const input = "👋 Hello";
    // 👋 is 4 bytes, space is 1 byte
    const result = truncateToLastNBytes(input, 5);
    expect(result).toBe("Hello");
  });

  it("should handle maxBytes of 0", () => {
    const input = "Hello World";
    const result = truncateToLastNBytes(input, 0);
    expect(result).toBe("");
  });
});

/**
 * 開いている接続を閉じてシングルトンを解除する。
 * SqliteDb.close() に依存しない（修正前コードでも同じ窓を再現できるように
 * し、回帰テストの有効性を保つ）。
 */
async function closeAndDetachSqliteDb(): Promise<void> {
  const existing: DatabaseConnection | null = SqliteDb.db;
  SqliteDb.db = null;
  if (existing) {
    await existing.close();
  }
}

/**
 * 回帰テスト: 未接続の窓で複数の get() が各自 open() を実行し、同一 DB
 * ファイルへ多重接続が開かれて SQLITE_BUSY（PRAGMA journal_mode=WAL の
 * 排他取得競合）を起こしていた。
 */
test("SqliteDb.get shares a single connection across concurrent calls", async () => {
  // 未接続の状態から開始し、競合する窓を再現する
  await closeAndDetachSqliteDb();

  const [first, second, third] = await Promise.all([
    SqliteDb.get(),
    SqliteDb.get(),
    SqliteDb.get(),
  ]);

  expect(second).toBe(first);
  expect(third).toBe(first);

  await closeAndDetachSqliteDb();
});

test("SqliteDb.close releases the connection so a later get reopens it", async () => {
  const first = await SqliteDb.get();

  await SqliteDb.close();
  expect(SqliteDb.db).toBeNull();

  const second = await SqliteDb.get();
  expect(second).not.toBe(first);

  await SqliteDb.close();
});
