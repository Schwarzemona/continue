// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import fs from "node:fs";

import type { ModelRole } from "@continuedev/config-yaml";
import type {
  OAuthClientInformationFull,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";

import type { SiteIndexingConfig } from "..";
import type { SharedConfigSchema } from "../config/sharedConfig";
import {
  salvageSharedConfig,
  sharedConfigSchema,
} from "../config/sharedConfig";

import { getErrorMessage } from "./errors";
import { getGlobalContextFilePath } from "./paths";

export type GlobalContextModelSelections = Partial<
  Record<ModelRole, string | null>
>;

export interface GlobalContextType {
  indexingPaused: boolean;
  lastSelectedProfileForWorkspace: Record<string, string | null>;
  lastSelectedOrgIdForWorkspace: Record<string, string | null>;
  selectedModelsByProfileId: Record<string, GlobalContextModelSelections>;
  cliSelectedModel?: string; // CLI-specific model selection for unauthenticated users

  /**
   * This is needed to handle the case where a JetBrains user has created
   * docs embeddings using one provider, and then updates to a new provider.
   *
   * For VS Code users, it is unnecessary since we use transformers.js by default.
   */
  hasDismissedConfigTsNoticeJetBrains: boolean;
  hasAlreadyCreatedAPromptFile: boolean;
  hasShownUnsupportedPlatformWarning: boolean;
  showConfigUpdateToast: boolean;
  isSupportedLanceDbCpuTargetForLinux: boolean;
  sharedConfig: SharedConfigSchema;
  failedDocs: SiteIndexingConfig[];
  shownDeprecatedProviderWarnings: Record<string, boolean>;
  autoUpdateCli: boolean;
  mcpOauthStorage: Record<
    string,
    {
      clientInformation?: OAuthClientInformationFull;
      tokens?: OAuthTokens;
      codeVerifier?: string;
    }
  >;
}

/**
 * A way to persist global state
 */
export class GlobalContext {
  update<T extends keyof GlobalContextType>(
    key: T,
    value: GlobalContextType[T],
  ) {
    const filepath = getGlobalContextFilePath();
    if (fs.existsSync(filepath)) {
      const data = fs.readFileSync(filepath, "utf-8");

      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch (e) {
        console.warn(
          `Error updating global context, attempting to salvage security-sensitive values: ${getErrorMessage(e)}`,
        );

        // Attempt to salvage security-sensitive values before deleting
        const salvaged: Partial<GlobalContextType> = {};
        try {
          // Try to partially parse the corrupted data to extract sharedConfig
          const match = /"sharedConfig"\s*:\s*({[^}]*})/.exec(data);
          if (match) {
            const sharedConfigObj: unknown = JSON.parse(match[1]);
            const salvagedSharedConfig = salvageSharedConfig(
              typeof sharedConfigObj === "object" && sharedConfigObj !== null
                ? sharedConfigObj
                : {},
            );
            if (Object.keys(salvagedSharedConfig).length > 0) {
              salvaged.sharedConfig = salvagedSharedConfig;
            }
          }
        } catch {
          // If salvage fails, continue with empty salvaged object
        }

        // Delete the corrupted file and recreate it fresh
        try {
          fs.unlinkSync(filepath);
        } catch (deleteError) {
          console.warn(
            `Error deleting corrupted global context file: ${getErrorMessage(deleteError)}`,
          );
        }

        // Recreate the file with salvaged values plus the new value
        const newData = { ...salvaged, [key]: value };

        fs.writeFileSync(filepath, JSON.stringify(newData, null, 2));
        return;
      }

      // ファイル内容がオブジェクトでない場合は破損として扱い、
      // 新規オブジェクトへ今回の値だけを書く。
      const record: Record<string, unknown> =
        typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : {};
      record[key] = value;
      fs.writeFileSync(filepath, JSON.stringify(record, null, 2));
    } else {
      fs.writeFileSync(filepath, JSON.stringify({ [key]: value }, null, 2));
    }
  }

  get<T extends keyof GlobalContextType>(
    key: T,
  ): GlobalContextType[T] | undefined {
    const filepath = getGlobalContextFilePath();
    if (!fs.existsSync(filepath)) {
      return undefined;
    }

    const data = fs.readFileSync(filepath, "utf-8");
    try {
      const parsed: unknown = JSON.parse(data);
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        Array.isArray(parsed)
      ) {
        return undefined;
      }
      // ファイル形式の境界として型を付ける（値の検証は利用側に委ねる）。
      return (parsed as Record<string, unknown>)[key] as
        GlobalContextType[T] | undefined;
    } catch (e) {
      console.warn(
        `Error parsing global context, deleting corrupted file: ${getErrorMessage(e)}`,
      );
      // Delete the corrupted file so it can be recreated fresh
      try {
        fs.unlinkSync(filepath);
      } catch (deleteError) {
        console.warn(
          `Error deleting corrupted global context file: ${getErrorMessage(deleteError)}`,
        );
      }
      return undefined;
    }
  }

  getSharedConfig(): SharedConfigSchema {
    const sharedConfig = this.get("sharedConfig") ?? {};
    const result = sharedConfigSchema.safeParse(sharedConfig);
    if (result.success) {
      return result.data;
    }
    // in case of damaged shared config, repair it
    // Attempt to salvage any values that are security concerns
    console.error("Failed to load shared config, salvaging...", result.error);
    const salvagedConfig = salvageSharedConfig(sharedConfig);
    this.update("sharedConfig", salvagedConfig);
    return salvagedConfig;
  }

  updateSharedConfig(
    newValues: Partial<SharedConfigSchema>,
  ): SharedConfigSchema {
    const currentSharedConfig = this.getSharedConfig();
    const updatedSharedConfig = { ...currentSharedConfig, ...newValues };
    this.update("sharedConfig", updatedSharedConfig);
    return updatedSharedConfig;
  }

  updateSelectedModel(
    profileId: string,
    role: ModelRole,
    title: string | null,
  ): GlobalContextModelSelections {
    const currentSelections = this.get("selectedModelsByProfileId") ?? {};
    const forProfile = currentSelections[profileId] ?? {};
    const newSelections = { ...forProfile, [role]: title };

    this.update("selectedModelsByProfileId", {
      ...currentSelections,
      [profileId]: newSelections,
    });
    return newSelections;
  }
}
