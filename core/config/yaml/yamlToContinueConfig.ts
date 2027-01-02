// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { RequestOptions, Rule } from "@continuedev/config-yaml";
import { mergeConfigYamlRequestOptions } from "@continuedev/config-yaml";
import type {
  InternalMcpOptions,
  InternalSseMcpOptions,
  InternalStdioMcpOptions,
  InternalStreamableHttpMcpOptions,
  RuleWithSource,
} from "../..";

export function convertYamlRuleToContinueRule(rule: Rule): RuleWithSource {
  if (typeof rule === "string") {
    return {
      rule,
      source: "rules-block",
    };
  }
  return {
    source: "rules-block",
    rule: rule.rule,
    globs: rule.globs,
    name: rule.name,
    description: rule.description,
    sourceFile: rule.sourceFile,
    alwaysApply: rule.alwaysApply,
    invokable: rule.invokable ?? false,
  };
}

/**
 * config-yaml の MCPServer（z.infer）は dist の型経由では core から
 * error 型（any）に落ちてしまうため、本関数で読むフィールドだけを
 * 構造型として受ける。形は packages/config-yaml の mcpServerSchema に対応する。
 */
interface YamlMcpServerBase {
  name: string;
  faviconUrl?: string;
  sourceFile?: string;
  connectionTimeout?: number;
}

type YamlMcpServerConfig =
  | (YamlMcpServerBase & {
      command: string;
      type?: "stdio";
      args?: string[];
      env?: Record<string, string>;
      cwd?: string;
    })
  | (YamlMcpServerBase & {
      url: string;
      type?: "sse" | "streamable-http";
      apiKey?: string;
      requestOptions?: RequestOptions;
    });

export function convertYamlMcpConfigToInternalMcpOptions(
  config: YamlMcpServerConfig,
  globalRequestOptions?: RequestOptions,
): InternalMcpOptions {
  const { connectionTimeout, faviconUrl, name, sourceFile } = config;
  const shared = {
    id: name,
    name,
    faviconUrl,
    timeout: connectionTimeout,
    sourceFile,
  };
  // Stdio
  if ("command" in config) {
    const { args, command, cwd, env, type } = config;
    const stdioOptions: InternalStdioMcpOptions = {
      ...shared,
      type,
      command,
      args,
      cwd,
      env,
    };
    return stdioOptions;
  }
  // HTTP/SSE
  const { type, url, apiKey, requestOptions } = config;
  const httpSseConfig:
    InternalStreamableHttpMcpOptions | InternalSseMcpOptions = {
    ...shared,
    type,
    url,
    apiKey,
    requestOptions: mergeConfigYamlRequestOptions(
      requestOptions,
      globalRequestOptions,
    ),
  };
  return httpSseConfig;
}
