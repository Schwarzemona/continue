// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigJson } from "@continuedev/config-types";
import type { ConfigYaml } from "./schemas/index.js";
import type { ModelRole } from "./schemas/models.js";

type ModelYaml = NonNullable<ConfigYaml["models"]>[number];
type ContextYaml = NonNullable<ConfigYaml["context"]>[number];
type PromptYaml = NonNullable<ConfigYaml["prompts"]>[number];

function convertModel(
  m: ConfigJson["models"][number],
  roles: ModelRole[],
): ModelYaml {
  return {
    name: m.title,
    provider: m.provider,
    model: m.model,
    apiKey: m.apiKey,
    apiBase: m.apiBase,
    roles,
    requestOptions: m.requestOptions,
    defaultCompletionOptions: m.completionOptions,
  };
}

function convertEmbeddingsProvider(
  m: NonNullable<ConfigJson["embeddingsProvider"]>,
): ModelYaml {
  return {
    name: "Embeddings Model",
    provider: m.provider,
    model: m.model ?? "",
    apiKey: m.apiKey,
    apiBase: m.apiBase,
    roles: ["embed"],
  };
}

function convertReranker(m: NonNullable<ConfigJson["reranker"]>): ModelYaml {
  // params は Record<string, any> のため、文字列でない値は採用しない
  const paramString = (value: unknown): string | undefined =>
    typeof value === "string" ? value : undefined;
  return {
    name: "Reranker",
    provider: m.name,
    model: paramString(m.params?.model) ?? "",
    apiKey: paramString(m.params?.apiKey),
    apiBase: paramString(m.params?.apiBase),
    roles: ["rerank"],
  };
}

function isModelDescription(
  value: unknown,
): value is ConfigJson["models"][number] {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.title === "string" &&
    typeof record.provider === "string" &&
    typeof record.model === "string"
  );
}

function convertContext(configJson: ConfigJson): ContextYaml[] {
  const context: ContextYaml[] =
    configJson.contextProviders?.map((ctx) => {
      // ctx providers that weren't given official blocks
      if (
        ["web", "debugger", "issue", "database", "google", "http"].includes(
          ctx.name,
        )
      ) {
        return {
          provider: ctx.name,
          params: ctx.params,
        };
      }
      return {
        uses: `continuedev/${ctx.name === "open" ? "open-files" : ctx.name}-context`,
        with: ctx.params,
      };
    }) ?? [];

  return context;
}

function convertCustomCommand(
  cmd: NonNullable<ConfigJson["customCommands"]>[number],
): PromptYaml {
  return {
    name: cmd.name,
    description: cmd.description,
    // The type is wrong in @continuedev/config-types: prompt が型にない
    prompt: (cmd as typeof cmd & { prompt?: string }).prompt ?? "",
  };
}

interface McpJsonServer {
  transport: {
    command: string;
    args?: string[];
    env?: Record<string, string>;
    server_name?: string;
  };
}

function convertMcp(
  mcp: McpJsonServer,
): NonNullable<ConfigYaml["mcpServers"]>[number] {
  const { transport } = mcp;
  const { command, args, env, server_name } = transport;

  return {
    command,
    args,
    env,
    name:
      server_name !== undefined && server_name !== ""
        ? server_name
        : "MCP Server",
  };
}

function convertDoc(
  doc: NonNullable<ConfigJson["docs"]>[number],
): NonNullable<ConfigYaml["docs"]>[number] {
  return {
    name: doc.title,
    startUrl: doc.startUrl,
    rootUrl: doc.rootUrl,
    faviconUrl: doc.faviconUrl,
  };
}

export function convertJsonToYamlConfig(configJson: ConfigJson): ConfigYaml {
  // models
  const models = configJson.models.map((m) => convertModel(m, ["chat"]));
  // 型上は単一モデルだが、旧形式の配列で渡される場合があるため unknown で受ける
  const rawAutocompleteModel: unknown = configJson.tabAutocompleteModel;
  const autocompleteModels: ConfigJson["models"] = Array.isArray(
    rawAutocompleteModel,
  )
    ? rawAutocompleteModel.filter(isModelDescription)
    : isModelDescription(rawAutocompleteModel)
      ? [rawAutocompleteModel]
      : [];
  models.push(
    ...autocompleteModels.map((m) => convertModel(m, ["autocomplete"])),
  );

  if (configJson.embeddingsProvider) {
    models.push(convertEmbeddingsProvider(configJson.embeddingsProvider));
  }

  if (configJson.reranker) {
    models.push(convertReranker(configJson.reranker));
  }

  // context
  const context = convertContext(configJson);

  // mcpServers
  // Types for "experimental" don't exist
  const mcpServers = (
    configJson as ConfigJson & {
      experimental?: { modelContextProtocolServers?: McpJsonServer[] };
    }
  ).experimental?.modelContextProtocolServers?.map(convertMcp);

  // prompts
  const prompts = configJson.customCommands?.map(convertCustomCommand);

  // docs
  const docs = configJson.docs?.map(convertDoc);

  const configYaml: ConfigYaml = {
    name: "Continue Config",
    version: "0.0.1",
    models,
    context,
    rules:
      configJson.systemMessage !== undefined && configJson.systemMessage !== ""
        ? [configJson.systemMessage]
        : undefined,
    prompts,
    mcpServers,
    docs,
    requestOptions: configJson.requestOptions,
  };

  return configYaml;
}
