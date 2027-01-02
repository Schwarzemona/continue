// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { RequestOptions } from "../browser.js";
import { BLOCK_TYPES } from "../browser.js";
import type { AssistantUnrolled, ConfigYaml } from "../schemas/index.js";
import { BlockDuplicationDetector } from "./blockDuplicationDetector.js";

export function mergePackages(
  current: ConfigYaml,
  incoming: ConfigYaml,
): ConfigYaml {
  return {
    ...current,
    models: [...(current.models ?? []), ...(incoming.models ?? [])],
    context: [...(current.context ?? []), ...(incoming.context ?? [])],
    mcpServers: [...(current.mcpServers ?? []), ...(incoming.mcpServers ?? [])],
    rules: [...(current.rules ?? []), ...(incoming.rules ?? [])],
    prompts: [...(current.prompts ?? []), ...(incoming.prompts ?? [])],
    docs: [...(current.docs ?? []), ...(incoming.docs ?? [])],
    env: { ...current.env, ...incoming.env },
    requestOptions: mergeConfigYamlRequestOptions(
      current.requestOptions,
      incoming.requestOptions,
    ),
  };
}

export function mergeUnrolledAssistants(
  current: AssistantUnrolled,
  incoming: AssistantUnrolled,
): AssistantUnrolled {
  const assistant: AssistantUnrolled = {
    ...current,
    env: { ...current.env, ...incoming.env },
    requestOptions: mergeConfigYamlRequestOptions(
      current.requestOptions,
      incoming.requestOptions,
    ),
  };

  const duplicationDetector = new BlockDuplicationDetector();
  for (const blockType of BLOCK_TYPES) {
    const allOfType = [
      ...(incoming[blockType] ?? []),
      ...(current[blockType] ?? []),
    ];
    const deduplicated: typeof allOfType = [];
    for (const block of allOfType) {
      // 型に反する undefined 要素も従来どおり除くため unknown で判定する
      const candidate: unknown = block;
      if (
        candidate !== null &&
        candidate !== undefined &&
        candidate !== "" &&
        !duplicationDetector.isDuplicated(block, blockType)
      ) {
        deduplicated.push(block);
      }
    }
    if (deduplicated.length > 0) {
      (assistant as Record<typeof blockType, unknown>)[blockType] =
        deduplicated;
    } else {
      assistant[blockType] = undefined;
    }
  }

  return assistant;
}

export function mergeConfigYamlRequestOptions(
  base: RequestOptions | undefined,
  global: RequestOptions | undefined,
): RequestOptions | undefined {
  if (!base && !global) {
    return undefined;
  }
  if (!base) {
    return global;
  }
  if (!global) {
    return base;
  }

  const headers = {
    ...global.headers,
    ...base.headers,
  };

  return {
    ...global,
    ...base, // base overrides for simple values as well as noProxy and extraBodyProperties
    headers: Object.keys(headers).length === 0 ? undefined : headers, // headers are the only thing that really merge
  };
}
