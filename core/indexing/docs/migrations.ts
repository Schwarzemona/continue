// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { Database } from "sqlite";
import type { Table } from "vectordb";

import { editConfigFile, migrate } from "../../util/paths.js";

import type { SqliteDocsRow } from "./DocsService.js";
import DocsService from "./DocsService.js";

export async function runLanceMigrations(table: Table) {
  await new Promise((resolve) => {
    void migrate(
      "rename_baseurl_column_for_lance_docs",
      async () => {
        try {
          // vectordb の schema 型（apache-arrow 由来）はこの構成では解決
          // できないため、unknown として受けて形を検証する。
          const schema: unknown = await table.schema;

          const fields: unknown =
            typeof schema === "object" && schema !== null && "fields" in schema
              ? schema.fields
              : undefined;
          if (
            Array.isArray(fields) &&
            fields.some(
              (field: unknown) =>
                typeof field === "object" &&
                field !== null &&
                "name" in field &&
                field.name === "baseurl",
            )
          ) {
            await table.alterColumns([{ path: "baseurl", rename: "starturl" }]);
          }
        } finally {
          resolve(undefined);
        }
      },
      () => {
        resolve(undefined);
      },
    );
  });
}

export async function runSqliteMigrations(db: Database) {
  await new Promise((resolve) => {
    void migrate(
      "sqlite_modify_docs_columns_and_copy_to_config",
      async () => {
        try {
          const pragma = await db.all<{ name: string }[]>(
            `PRAGMA table_info(${DocsService.sqlitebTableName});`,
          );

          // `pragma`（PRAGMA の結果行）を shadow しないため、column と呼ぶ。
          const hasFaviconCol = pragma.some(
            (column) => column.name === "favicon",
          );
          if (!hasFaviconCol) {
            await db.exec(
              `ALTER TABLE ${DocsService.sqlitebTableName} ADD COLUMN favicon BLOB;`,
            );
          }

          const hasBaseUrlCol = pragma.some(
            (column) => column.name === "baseUrl",
          );
          if (hasBaseUrlCol) {
            await db.exec(
              `ALTER TABLE ${DocsService.sqlitebTableName} RENAME COLUMN baseUrl TO startUrl;`,
            );
          }

          const needsToUpdateConfig = !hasFaviconCol || hasBaseUrlCol;
          if (needsToUpdateConfig) {
            const sqliteDocs = await db.all<
              Pick<SqliteDocsRow, "title" | "startUrl">[]
            >(`SELECT title, startUrl FROM ${DocsService.sqlitebTableName}`);
            editConfigFile(
              (config) => ({
                ...config,
                docs: [...(config.docs ?? []), ...sqliteDocs],
              }),
              (config) => ({
                ...config,
                docs: [
                  ...(config.docs ?? []),
                  ...sqliteDocs.map((doc) => ({
                    name: doc.title,
                    startUrl: doc.startUrl,
                  })),
                ],
              }),
            );
          }
        } finally {
          resolve(undefined);
        }
      },
      () => {
        resolve(undefined);
      },
    );
  });

  await new Promise((resolve) => {
    void migrate(
      "sqlite_delete_docs_with_no_embeddingsProviderId",
      async () => {
        try {
          const pragma = await db.all<{ name: string }[]>(
            `PRAGMA table_info(${DocsService.sqlitebTableName});`,
          );
          const hasEmbeddingsProviderColumn = pragma.some(
            (column) => column.name === "embeddingsProviderId",
          );
          if (!hasEmbeddingsProviderColumn) {
            // gotta just delete in this case since old docs will be unusable anyway
            await db.exec(`DROP TABLE ${DocsService.sqlitebTableName};`);
          }
        } finally {
          resolve(undefined);
        }
      },
      () => {
        resolve(undefined);
      },
    );
  });
}
