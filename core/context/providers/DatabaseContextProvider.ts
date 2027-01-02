// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { getDatabaseAdapter } from "dbinfoz";

import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  LoadSubmenuItemsArgs,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";
import { asRecord, isRecord, stringValue } from "../unknownValue.js";

type DatabaseConnection = {
  name: string;
  connection_type: string;
  connection: Record<string, unknown> & { database?: string };
};

type DatabaseOptions = {
  connections?: DatabaseConnection[];
};

function parseConnections(value: unknown): DatabaseConnection[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value.filter(isRecord).flatMap((connection) => {
    const name = stringValue(connection.name);
    const connectionType = stringValue(connection.connection_type);
    if (
      name === undefined ||
      connectionType === undefined ||
      !isRecord(connection.connection)
    ) {
      return [];
    }
    return [
      {
        name,
        connection_type: connectionType,
        connection: {
          ...connection.connection,
          database: stringValue(connection.connection.database),
        },
      },
    ];
  });
}

interface DatabaseAdapter {
  getAllTablesAndSchemas: (
    database: string | undefined,
  ) => Promise<Record<string, unknown>>;
}

/** dbinfoz は any を返すため、使うメソッドの存在を検証して型を付け直す。 */
function asDatabaseAdapter(value: unknown): DatabaseAdapter {
  if (isRecord(value) && typeof value.getAllTablesAndSchemas === "function") {
    return value as unknown as DatabaseAdapter;
  }
  throw new Error("データベースアダプターの形が想定と異なります");
}

async function getTablesAndSchemas(
  connection: DatabaseConnection,
): Promise<Record<string, unknown>> {
  const adapter = asDatabaseAdapter(
    getDatabaseAdapter(connection.connection_type, connection.connection),
  );
  const result: unknown = await adapter.getAllTablesAndSchemas(
    connection.connection.database,
  );
  return isRecord(result) ? result : {};
}

class DatabaseContextProvider extends BaseContextProvider<DatabaseOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      connections: parseConnections(record.connections),
    });
  }

  static description: ContextProviderDescription = {
    title: "database",
    displayTitle: "データベース",
    description: "テーブルスキーマ",
    type: "submenu",
    renderInlineAs: "",
  };

  get deprecationMessage() {
    return "データベースのコンテキストプロバイダーは非推奨であり、後のバージョンで削除される可能性があります。代わりに postgres-mcp (https://continue.dev/anthropic/postgres-mcp) のようなデータベース MCP サーバーの使用を検討してください。";
  }

  async getContextItems(
    query: string,
    _extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const contextItems: ContextItem[] = [];

    const connections = this.options.connections ?? [];

    const [connectionName, table] = query.split(".");

    for (const connection of connections) {
      if (connection.name === connectionName) {
        const tablesAndSchemas = await getTablesAndSchemas(connection);

        if (table === "all") {
          let prompt = `${connection.connection_type} の全テーブルのスキーマは `;
          prompt += JSON.stringify(tablesAndSchemas);

          const contextItem = {
            name: `${connectionName}-all-tables-schemas`,
            description: "全テーブルのスキーマ",
            content: prompt,
          };

          contextItems.push(contextItem);
        } else {
          const tables = Object.keys(tablesAndSchemas);

          tables.forEach((tableName) => {
            if (table === tableName) {
              let prompt = `${connection.connection_type} の ${tableName} のスキーマは `;
              prompt += JSON.stringify(tablesAndSchemas[tableName]);

              const contextItem = {
                name: `${connectionName}-${tableName}-schema`,
                description: `${tableName} のスキーマ`,
                content: prompt,
              };

              contextItems.push(contextItem);
            }
          });
        }
      }
    }

    return contextItems;
  }

  async loadSubmenuItems(
    _args: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    const contextItems: ContextSubmenuItem[] = [];
    const connections = this.options.connections ?? [];

    for (const connection of connections) {
      const tablesAndSchemas = await getTablesAndSchemas(connection);
      const tables = Object.keys(tablesAndSchemas);

      const contextItem = {
        id: `${connection.name}.all`,
        title: `${connection.name} の全テーブルスキーマ`,
        description: "",
      };

      contextItems.push(contextItem);

      tables.forEach((tableName) => {
        const tableContextItem = {
          id: `${connection.name}.${tableName}`,
          title: `${connection.name}.${tableName} のスキーマ`,
          description: "",
        };

        contextItems.push(tableContextItem);
      });
    }

    return contextItems;
  }
}

export default DatabaseContextProvider;
