// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  AssistantUnrolled,
  ConfigResult,
  PackageIdentifier,
  RegistryClient,
} from "@continuedev/config-yaml";
import { unrollAssistantFromContent } from "@continuedev/config-yaml";
import type { IDE } from "../..";
import { LocalPlatformClient } from "./LocalPlatformClient";

// This is a certain approach to unrolling local YAML where it
// 1. creates an assistant out of all local blocks
// 2. unrolls it like a local assistant
export async function unrollLocalYamlBlocks(
  packageIdentifiers: PackageIdentifier[],
  ide: IDE,
  registryClient: RegistryClient,
): Promise<ConfigResult<AssistantUnrolled>> {
  try {
    const unrollResult = await unrollAssistantFromContent(
      {
        uriType: "file",
        fileUri: "",
      },
      "name: FILLER\nschema: v1\nversion: 0.0.1",
      registryClient,
      {
        currentUserSlug: "",
        platformClient: new LocalPlatformClient(ide),
        renderSecrets: true,
        injectBlocks: packageIdentifiers,
      },
    );
    const config =
      "config" in unrollResult ? unrollResult.config : unrollResult;
    const errors = "errors" in unrollResult ? unrollResult.errors : [];
    return {
      config,
      errors,
      configLoadInterrupted: false,
    };
  } catch (error) {
    let message = "An unknown error occurred while loading local YAML blocks";
    if (error instanceof Error) {
      message += ": " + error.message;
    }
    return {
      config: undefined,
      errors: [{ message, fatal: false }],
      configLoadInterrupted: false,
    };
  }
}
