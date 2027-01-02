// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { createSelector } from "@reduxjs/toolkit";
import type { Tool } from "core";

// core の BrowserSerializedContinueConfig.tools は
// Omit<Tool, "preprocessArgs", "evaluateToolCallPolicy"> と Omit の引数が
// 3つあり型解決に失敗して any[] になる。直列化された Tool として扱う。
type SerializedTool = Omit<Tool, "preprocessArgs" | "evaluateToolCallPolicy">;
import { BUILT_IN_GROUP_NAME } from "core/tools/builtIn";
import { DEFAULT_TOOL_SETTING } from "../slices/uiSlice";
import type { RootState } from "../store";

export const selectActiveTools = createSelector(
  [
    (store: RootState) => store.session.mode,
    (store: RootState): SerializedTool[] =>
      store.config.config.tools as unknown as SerializedTool[],
    (store: RootState) => store.ui.toolSettings,
    (store: RootState) => store.ui.toolGroupSettings,
  ],
  (mode, tools, policies, groupPolicies): Tool[] => {
    if (mode === "chat") {
      return [];
    }
    const enabledTools = tools.filter((tool) => {
      const userPolicy = Object.hasOwn(policies, tool.function.name)
        ? policies[tool.function.name]
        : undefined;
      const toolPolicy =
        userPolicy ?? tool.defaultToolPolicy ?? DEFAULT_TOOL_SETTING;
      return (
        toolPolicy !== "disabled" && groupPolicies[tool.group] !== "exclude"
      );
    });
    if (mode === "plan") {
      return enabledTools.filter(
        (t) => t.group !== BUILT_IN_GROUP_NAME || t.readonly,
      );
    }
    return enabledTools;
  },
);
