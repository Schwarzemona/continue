// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ConfigValidationError,
  RequestOptions,
} from "@continuedev/config-yaml";
import {
  claudeCodeLikeConfigFileSchema,
  claudeDesktopLikeConfigFileSchema,
  convertJsonMcpConfigToYamlMcpConfig,
  mcpServersJsonSchema,
} from "@continuedev/config-yaml";
import * as JSONC from "comment-json";
import ignore from "ignore";
import type { IDE, InternalMcpOptions } from "../../..";
import { convertYamlMcpConfigToInternalMcpOptions } from "../../../config/yaml/yamlToContinueConfig";
import {
  DEFAULT_IGNORE_DIRS,
  DEFAULT_IGNORE_FILETYPES,
} from "../../../indexing/ignore";
import { walkDir } from "../../../indexing/walkDir";
import { deduplicateArray } from "../../../util";
import { getGlobalFolderWithName } from "../../../util/paths";
import { localPathToUri } from "../../../util/pathToUri";
import { getUriPathBasename, joinPathsToUri } from "../../../util/uri";
import { isRecord } from "../../unknownValue.js";

/**
 * @continuedev/config-yaml の McpJsonConfig は zod record 推論の影響で
 * eslint 側では error 型になるため、スキーマ検証済みの値を unknown 経由で
 * 受け、スキーマの形をここで写して型を付け直す。
 * 実検証は config-yaml のスキーマが済ませている。
 */
type McpJsonConfigLike = {
  type?: string;
  url?: string;
  headers?: Record<string, string>;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  envFile?: string;
};

function entriesToValidConfigs(
  servers: unknown,
  uri: string,
): { name: string; mcpJson: McpJsonConfigLike; uri: string }[] {
  if (!isRecord(servers)) {
    return [];
  }
  return Object.entries(servers).map(([name, mcpJson]) => ({
    name,
    mcpJson: mcpJson as McpJsonConfigLike,
    uri,
  }));
}

/**
 * Loads MCP configs from JSON files in ~/.continue/mcpServers and workspace .continue/mcpServers
 */
export async function loadJsonMcpConfigs(
  ide: IDE,
  includeGlobal: boolean,
  globalRequestOptions?: RequestOptions,
): Promise<{
  mcpServers: InternalMcpOptions[];
  errors: ConfigValidationError[];
}> {
  const errors: ConfigValidationError[] = [];

  // Get dirs
  const workspaceDirs = await ide.getWorkspaceDirs();
  const mcpDirs = workspaceDirs.map((dir) =>
    joinPathsToUri(dir, ".continue", "mcpServers"),
  );
  if (includeGlobal) {
    mcpDirs.push(localPathToUri(getGlobalFolderWithName("mcpServers")));
  }

  // Get json files and their contents
  const overrideDefaultIgnores = ignore()
    .add(
      DEFAULT_IGNORE_FILETYPES.filter(
        (val) => !["config.json", "settings.json"].includes(val),
      ),
    )
    .add(DEFAULT_IGNORE_DIRS);

  const jsonFiles: { uri: string; content: string }[] = [];

  await Promise.all(
    mcpDirs.map(async (dir) => {
      const exists = await ide.fileExists(dir);
      if (!exists) {
        return;
      }
      try {
        const uris = await walkDir(dir, ide, {
          overrideDefaultIgnores,
          source: "get mcp json files",
        });
        const jsonUris = uris.filter((uri) => uri.endsWith(".json"));
        await Promise.all(
          jsonUris.map(async (uri) => {
            try {
              const content = await ide.readFile(uri);
              jsonFiles.push({ uri, content });
            } catch (e) {
              errors.push({
                fatal: false,
                message: `Failed to read MCP server JSON file at ${uri}: ${e instanceof Error ? e.message : String(e)}`,
              });
            }
          }),
        );
      } catch (e) {
        errors.push({
          fatal: false,
          message: `Failed to check for MCP JSON files in ${dir}: ${e instanceof Error ? e.message : String(e)}`,
        });
      }
    }),
  );

  const validJsonConfigs: {
    name: string;
    mcpJson: McpJsonConfigLike;
    uri: string;
  }[] = [];
  for (const { content, uri } of jsonFiles) {
    try {
      const json: unknown = JSONC.parse(content);
      // Try parsing as a file with mcpServers and multiple servers (claude code/desktop-esque format)
      const claudeCodeFileParsed =
        claudeCodeLikeConfigFileSchema.safeParse(json);
      if (claudeCodeFileParsed.success) {
        const parsedData: unknown = claudeCodeFileParsed.data;
        const dataRecord = isRecord(parsedData) ? parsedData : {};
        validJsonConfigs.push(
          ...entriesToValidConfigs(dataRecord.mcpServers, uri),
        );
        if (isRecord(dataRecord.projects)) {
          for (const project of Object.values(dataRecord.projects)) {
            if (isRecord(project)) {
              validJsonConfigs.push(
                ...entriesToValidConfigs(project.mcpServers, uri),
              );
            }
          }
        }
      } else {
        const claudeDesktopFileParsed =
          claudeDesktopLikeConfigFileSchema.safeParse(json);
        if (claudeDesktopFileParsed.success) {
          const desktopData: unknown = claudeDesktopFileParsed.data;
          validJsonConfigs.push(
            ...entriesToValidConfigs(
              isRecord(desktopData) ? desktopData.mcpServers : undefined,
              uri,
            ),
          );
        } else {
          // Try parsing as single JSON file
          const singleConfigParsed = mcpServersJsonSchema.safeParse(json);
          if (singleConfigParsed.success) {
            const singleData: unknown = singleConfigParsed.data;
            validJsonConfigs.push({
              mcpJson: singleData as McpJsonConfigLike,
              name: getUriPathBasename(uri).replace(".json", ""),
              uri,
            });
          } else {
            errors.push({
              fatal: false,
              message: `MCP JSON file at ${uri} doesn't match a supported MCP JSON configuration format`,
            });
          }
        }
      }
    } catch (e) {
      errors.push({
        fatal: false,
        message: `Error parsing MCP JSON file at ${uri}: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  // De-duplicate
  const deduplicatedJsonConfigs = deduplicateArray(
    validJsonConfigs,
    (a, b) => a.name === b.name,
  );

  // Two levels of conversion for now.
  const yamlConfigs = deduplicatedJsonConfigs.map((c) => {
    // 戻り値の型が eslint 側で解決できないため unknown を経由して付け直す
    const converted: unknown = convertJsonMcpConfigToYamlMcpConfig(
      c.name,
      c.mcpJson as Parameters<typeof convertJsonMcpConfigToYamlMcpConfig>[1],
    );
    const convertedRecord = isRecord(converted) ? converted : {};
    const warnings = Array.isArray(convertedRecord.warnings)
      ? convertedRecord.warnings.filter(
          (warning): warning is string => typeof warning === "string",
        )
      : [];
    const yamlConfig = {
      ...(isRecord(convertedRecord.yamlConfig)
        ? convertedRecord.yamlConfig
        : {}),
      sourceFile: c.uri,
    };
    return { warnings, yamlConfig };
  });

  const mcpServers = yamlConfigs.map((c) => {
    errors.push(
      ...c.warnings.map((warning) => ({
        fatal: false,
        message: warning,
        uri: c.yamlConfig.sourceFile,
      })),
    );
    return convertYamlMcpConfigToInternalMcpOptions(
      c.yamlConfig as Parameters<
        typeof convertYamlMcpConfigToInternalMcpOptions
      >[0],
      globalRequestOptions,
    );
  });
  // Parse and convert files
  return {
    mcpServers,
    errors,
  };
}
