// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// ProfileHandlers manage the loading of a config, allowing us to abstract over different ways of getting to a ContinueConfig

import type { ConfigResult } from "@continuedev/config-yaml";
import type { ContinueConfig } from "../../index.js";
import type { ProfileDescription } from "../ProfileLifecycleManager.js";

// After we have the ContinueConfig, the ConfigHandler takes care of everything else (loading models, lifecycle, etc.)
export interface IProfileLoader {
  description: ProfileDescription;
  doLoadConfig(): Promise<ConfigResult<ContinueConfig>>;
  setIsActive(isActive: boolean): void;
}
