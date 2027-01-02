// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
} from "../../index.js";
import { getErrorMessage } from "../../util/errors";
import { BaseContextProvider } from "../index.js";
import { asRecord, numberValue, stringValue } from "../unknownValue.js";

type PostgresOptions = {
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  schema?: string;
  sampleRows?: number;
};

class PostgresContextProvider extends BaseContextProvider<PostgresOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      host: stringValue(record.host),
      port: numberValue(record.port),
      user: stringValue(record.user),
      password: stringValue(record.password),
      database: stringValue(record.database),
      schema: stringValue(record.schema),
      sampleRows: numberValue(record.sampleRows),
    });
  }

  static description: ContextProviderDescription = {
    title: "postgres",
    displayTitle: "PostgreSQL",
    description: "PostgreSQLのテーブルスキーマとサンプル行を取得します",
    type: "submenu",
    renderInlineAs: "",
  };

  static ALL_TABLES = "__all_tables";
  static DEFAULT_SAMPLE_ROWS = 3;

  private async getPool() {
    const pg = await import("pg");

    return new pg.Pool({
      host: this.options.host,
      port: this.options.port,
      user: this.options.user,
      password: this.options.password,
      database: this.options.database,
    });
  }

  private async getTableNames(pool: {
    query: (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;
  }): Promise<string[]> {
    const schema = this.options.schema ?? "public";
    const tablesInfoQuery = `
SELECT table_schema, table_name
FROM information_schema.tables WHERE table_schema = '${schema}'`;
    const { rows: tablesInfo } = await pool.query(tablesInfoQuery);
    return tablesInfo.map(
      (tableInfo) =>
        `${stringValue(tableInfo.table_schema) ?? ""}.${stringValue(tableInfo.table_name) ?? ""}`,
    );
  }

  async getContextItems(
    query = "",
    _: ContextProviderExtras = {} as ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const pool = await this.getPool();

    try {
      const contextItems: ContextItem[] = [];

      const tableNames = [];
      if (query === PostgresContextProvider.ALL_TABLES) {
        tableNames.push(...(await this.getTableNames(pool)));
      } else {
        tableNames.push(query);
      }

      for (const tableName of tableNames) {
        // Get the table schema
        if (!tableName.includes(".")) {
          throw new Error(
            `テーブル名は schema.table_name の形式である必要があります。取得した値: ${tableName}`,
          );
        }
        const schemaQuery = `
SELECT column_name, data_type, character_maximum_length
FROM INFORMATION_SCHEMA.COLUMNS
WHERE table_schema = '${tableName.split(".")[0]}'
  AND table_name = '${tableName.split(".")[1]}'`;
        console.log("schemaQuery", schemaQuery);
        const { rows: tableSchema } = await pool.query(schemaQuery);

        // Get the sample rows
        const sampleRows =
          this.options.sampleRows ??
          PostgresContextProvider.DEFAULT_SAMPLE_ROWS;
        const { rows: sampleRowResults } = await pool.query(`
SELECT *
FROM ${tableName}
LIMIT ${sampleRows}`);

        // Create prompt from the table schema and sample rows
        let prompt = `Postgres schema for database ${this.options.database} table ${tableName}:\n`;
        prompt += `${JSON.stringify(tableSchema, null, 2)}\n\n`;
        prompt += `Sample rows: ${JSON.stringify(sampleRowResults, null, 2)}`;

        contextItems.push({
          name: `${this.options.database}-${tableName}-schema-and-sample-rows`,
          description: `テーブル ${tableName} のスキーマとサンプル行`,
          content: prompt,
        });
      }

      return contextItems;
    } catch (error) {
      throw new Error(
        `PostgreSQLデータベースのクエリに失敗しました: ${getErrorMessage(error)}`,
        {
          cause: error,
        },
      );
    }
  }

  async loadSubmenuItems(
    _: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    const pool = await this.getPool();

    try {
      const contextItems: ContextSubmenuItem[] = [];
      const tableNames = await this.getTableNames(pool);

      for (const tableName of tableNames) {
        contextItems.push({
          id: tableName,
          title: tableName,
          description: `${tableName} のスキーマと ${this.options.sampleRows} 件のサンプル行。`,
        });
      }
      contextItems.push({
        id: PostgresContextProvider.ALL_TABLES,
        title: "すべてのテーブル",
        description: `すべてのテーブルのスキーマと、それぞれの ${this.options.sampleRows} 件のサンプル行。`,
      });

      return contextItems;
    } catch (error) {
      throw new Error(
        `PostgreSQLデータベースのクエリに失敗しました: ${getErrorMessage(error)}`,
        {
          cause: error,
        },
      );
    }
  }

  get deprecationMessage() {
    return "Postgres コンテキストプロバイダーは非推奨となりました。代わりに Postgres MCP (例: github.com/crystaldba/postgres-mcp) の使用を検討してください。";
  }
}

export default PostgresContextProvider;
