// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigResult } from "@continuedev/config-yaml";

import type { ContinueConfig, IDE, ILLMLogger } from "../../index.js";
import type { ProfileDescription } from "../ProfileLifecycleManager.js";

import { getPrimaryConfigFilePath } from "../../util/paths.js";
import { localPathToUri } from "../../util/pathToUri.js";
import { getUriPathBasename } from "../../util/uri.js";
import doLoadConfig from "./doLoadConfig.js";
import type { IProfileLoader } from "./IProfileLoader.js";

export default class LocalProfileLoader implements IProfileLoader {
  static ID = "local";

  description: ProfileDescription;

  constructor(
    private readonly ide: IDE,
    private readonly llmLogger: ILLMLogger,
    private readonly overrideAssistantFile?:
      { path: string; content: string } | undefined,
  ) {
    this.description = {
      id: overrideAssistantFile?.path ?? LocalProfileLoader.ID,
      fullSlug: {
        ownerSlug: "",
        packageSlug: "",
        versionSlug: "",
      },
      iconUrl: "",
      title:
        overrideAssistantFile?.path !== undefined &&
        overrideAssistantFile.path !== ""
          ? getUriPathBasename(overrideAssistantFile.path)
          : "設定",
      errors: undefined,
      uri:
        overrideAssistantFile?.path ??
        localPathToUri(getPrimaryConfigFilePath()),
      rawYaml: undefined,
    };
  }

  async doLoadConfig(): Promise<ConfigResult<ContinueConfig>> {
    const result = await doLoadConfig({
      ide: this.ide,
      llmLogger: this.llmLogger,
      profileId: this.description.id,
      overrideConfigYamlByPath: this.overrideAssistantFile?.path,
      packageIdentifier: {
        uriType: "file",
        fileUri: this.overrideAssistantFile?.path ?? getPrimaryConfigFilePath(),
        // Pass pre-read content to bypass fs.readFileSync, which fails for
        // vscode-remote:// URIs when Windows host connects to WSL (#10450)
        content: this.overrideAssistantFile?.content,
      },
    });

    this.description.errors = result.errors;

    // Use the config name from the loaded config (avoids duplicate file reads
    // and works in environments like WSL where paths may differ)
    if (result.configName !== undefined && result.configName !== "") {
      this.description.title = result.configName;
    }

    return result;
  }

  setIsActive(_isActive: boolean): void {
    // no-op: ローカルプロファイルは常時 active。IProfileLoader の契約を満たすための空実装
  }
}
