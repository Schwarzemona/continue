// File name: devdataSqlite.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { open } from "sqlite";
import type * as SqliteModule from "sqlite";
import { vi } from "vitest";

import type { DatabaseConnection } from "../indexing/refreshIndex.js";

import { DevDataSqliteDb } from "./devdataSqlite";

// open をラップして接続回数を検証できるようにする（実動作は保つ）
vi.mock("sqlite", async (importOriginal) => {
  const actual = await importOriginal<typeof SqliteModule>();
  return { ...actual, open: vi.fn(actual.open) };
});

/**
 * 開いている接続を閉じてシングルトンを解除する。
 * DevDataSqliteDb.close() に依存しない（修正前コードでも同じ窓を再現できる
 * ようにし、回帰テストの有効性を保つ）。
 */
async function closeAndDetachDevDataDb(): Promise<void> {
  const existing: DatabaseConnection | null = DevDataSqliteDb.db;
  DevDataSqliteDb.db = null;
  if (existing) {
    await existing.close();
  }
}

/**
 * 回帰テスト: 未接続の窓で複数の get() が各自 open() を実行し、同一 DB
 * ファイルへ多重接続が開かれて、createTables の ALTER TABLE などの排他操作が
 * 競合して SQLITE_BUSY を起こしていた。
 */
test("DevDataSqliteDb.get opens the connection only once for concurrent calls", async () => {
  // 未接続の状態から開始し、競合する窓を再現する
  await closeAndDetachDevDataDb();
  vi.mocked(open).mockClear();

  const [first, second, third] = await Promise.all([
    DevDataSqliteDb.get(),
    DevDataSqliteDb.get(),
    DevDataSqliteDb.get(),
  ]);

  // 多重 open は接続リークと排他操作競合の原因になるため、1回に抑える
  expect(vi.mocked(open).mock.calls).toHaveLength(1);
  expect(second).toBe(first);
  expect(third).toBe(first);

  await closeAndDetachDevDataDb();
});

test("DevDataSqliteDb.close releases the connection so a later get reopens it", async () => {
  const first = await DevDataSqliteDb.get();

  await DevDataSqliteDb.close();
  expect(DevDataSqliteDb.db).toBeNull();

  const second = await DevDataSqliteDb.get();
  expect(second).not.toBe(first);

  await DevDataSqliteDb.close();
});
