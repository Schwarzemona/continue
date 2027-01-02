// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import fs from "fs";

import { open } from "sqlite";
import sqlite3 from "sqlite3";

import type { DatabaseConnection } from "../indexing/refreshIndex.js";

import { getDevDataSqlitePath } from "../util/paths.js";

/* The Dev Data SQLITE table is only used for local tokens generated */
export class DevDataSqliteDb {
  static db: DatabaseConnection | null = null;
  /**
   * 接続確立中の Promise を共有する。
   * db が未設定の窓で複数の呼び出しが各自 open() を実行すると、同一 DB
   * ファイルへ多重接続が開かれ、createTables の ALTER TABLE などの排他操作が
   * 競合して SQLITE_BUSY を起こす。
   */
  private static openPromise: Promise<DatabaseConnection> | null = null;

  private static async createTables(db: DatabaseConnection) {
    await db.exec(
      `CREATE TABLE IF NOT EXISTS tokens_generated (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            model TEXT NOT NULL,
            provider TEXT NOT NULL,
            tokens_generated INTEGER NOT NULL,
            tokens_prompt INTEGER NOT NULL DEFAULT 0,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
    );

    // Add tokens_prompt column if it doesn't exist
    const columnCheckResult = await db.all<{ name: string }[]>(
      "PRAGMA table_info(tokens_generated);",
    );
    const columnExists = columnCheckResult.some(
      (col) => col.name === "tokens_prompt",
    );
    if (!columnExists) {
      await db.exec(
        "ALTER TABLE tokens_generated ADD COLUMN tokens_prompt INTEGER NOT NULL DEFAULT 0;",
      );
    }
  }

  public static async logTokensGenerated(
    model: string,
    provider: string,
    promptTokens: number,
    generatedTokens: number,
  ) {
    const db = await DevDataSqliteDb.get();
    await db.run(
      "INSERT INTO tokens_generated (model, provider, tokens_prompt, tokens_generated) VALUES (?, ?, ?, ?)",
      [model, provider, promptTokens, generatedTokens],
    );
  }

  public static async getTokensPerDay(): Promise<
    { day: string; promptTokens: number; generatedTokens: number }[]
  > {
    const db = await DevDataSqliteDb.get();
    const result = await db.all<
      { day: string; promptTokens: number; generatedTokens: number }[]
    >(
      // Return a sum of tokens_generated and tokens_prompt columns aggregated by day
      `SELECT date(timestamp) as day, sum(tokens_prompt) as promptTokens, sum(tokens_generated) as generatedTokens
        FROM tokens_generated
        GROUP BY date(timestamp)`,
    );
    return result;
  }

  public static async getTokensPerModel(): Promise<
    { model: string; promptTokens: number; generatedTokens: number }[]
  > {
    const db = await DevDataSqliteDb.get();
    const result = await db.all<
      { model: string; promptTokens: number; generatedTokens: number }[]
    >(
      // Return a sum of tokens_generated and tokens_prompt columns aggregated by model
      `SELECT model, sum(tokens_prompt) as promptTokens, sum(tokens_generated) as generatedTokens
        FROM tokens_generated
        GROUP BY model`,
    );
    return result;
  }

  static async get() {
    const devDataSqlitePath = getDevDataSqlitePath();
    if (DevDataSqliteDb.db && fs.existsSync(devDataSqlitePath)) {
      return DevDataSqliteDb.db;
    }

    // 既に接続確立中なら、その Promise を共有して open() の多重実行を防ぐ
    if (DevDataSqliteDb.openPromise) {
      return DevDataSqliteDb.openPromise;
    }

    DevDataSqliteDb.openPromise =
      DevDataSqliteDb.openAndPrepare(devDataSqlitePath);
    try {
      return await DevDataSqliteDb.openPromise;
    } finally {
      // 失敗時に保留状態を残すと、以降の呼び出しが同じ失敗を再生して
      // リトライできなくなるため解除する
      DevDataSqliteDb.openPromise = null;
    }
  }

  private static async openAndPrepare(
    filepath: string,
  ): Promise<DatabaseConnection> {
    const db = await open({
      filename: filepath,
      driver: sqlite3.Database,
    });

    try {
      await db.exec("PRAGMA busy_timeout = 3000;");
      await DevDataSqliteDb.createTables(db);
    } catch (error) {
      // 失敗した接続を残すとロックとリークの原因になる。close 失敗は
      // 元の例外を優先する。
      await db.close().catch(() => undefined);
      throw error;
    }

    // テーブル準備が完了してから公開する（未完成の接続を返さない）
    DevDataSqliteDb.db = db;
    return db;
  }

  /**
   * 接続を閉じてシングルトンを解除する。DB ファイルを削除する前や、
   * 未接続の状態へ決定論的に戻したいときに使う。
   */
  static async close(): Promise<void> {
    const pending = DevDataSqliteDb.openPromise;
    DevDataSqliteDb.openPromise = null;
    if (pending) {
      // 確立中の接続は閉じる対象として拾得するため待つ（失敗は握りつぶす）
      await pending.catch(() => undefined);
    }

    const db = DevDataSqliteDb.db;
    DevDataSqliteDb.db = null;
    if (db) {
      await db.close();
    }
  }
}
