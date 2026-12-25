// File name: clearIndexes.vitest.ts
// © 2026 Schwarzemona All rights reserved.
import { vi } from "vitest";

import { testConfigHandler, testIde } from "../test/fixtures.js";
import { setUpTestDir, tearDownTestDir } from "../test/testDir.js";

import { CodebaseIndexer } from "./CodebaseIndexer.js";
import { SqliteDb } from "./refreshIndex.js";

/**
 * 回帰テスト: clearIndexes() が接続を閉じずに DB ファイルを削除していたため、
 * 古い接続と WAL/SHM が残り、再作成後の PRAGMA journal_mode=WAL が
 * SQLITE_BUSY で競合し得た。
 */
test("CodebaseIndexer.clearIndexes closes the connection before deleting the db file", async () => {
  setUpTestDir();

  const indexer = new CodebaseIndexer(
    testConfigHandler,
    testIde,
    undefined,
    false,
  );
  // init 由来の実索引を抑止する
  vi.spyOn(indexer, "refreshCodebaseIndex").mockImplementation(async () => {
    // no-op
  });
  await indexer.initPromise;

  // 接続を確立した状態で clearIndexes を呼ぶ
  const before = await SqliteDb.get();
  expect(SqliteDb.db).not.toBeNull();

  await indexer.clearIndexes();

  // 接続を閉じていなければ、削除後の再作成で WAL 競合が起こる
  expect(SqliteDb.db).toBeNull();

  // 削除後に再接続できること（SQLITE_BUSY にならないこと）
  const after = await SqliteDb.get();
  expect(after).not.toBe(before);

  await SqliteDb.close();
  tearDownTestDir();
});
