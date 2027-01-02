// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolPolicy } from "@continuedev/terminal-security";
import { BuiltInToolNames } from "core/tools/builtIn";
import { clearToolPolicy, setToolPolicy } from "../redux/slices/uiSlice";
import type { AppDispatch } from "../redux/store";

const validPolicyValues: ToolPolicy[] = [
  "allowedWithPermission",
  "allowedWithoutPermission",
  "disabled",
];
function migrateToolPolicies(dispatch: AppDispatch) {
  const toFromMap: Record<string, string[]> = {
    [BuiltInToolNames.ReadFile]: ["builtin_read_file"],
    [BuiltInToolNames.EditExistingFile]: ["builtin_edit_existing_file"],
    [BuiltInToolNames.ReadCurrentlyOpenFile]: [
      "builtin_read_currently_open_file",
    ],
    [BuiltInToolNames.CreateNewFile]: ["builtin_create_new_file"],
    [BuiltInToolNames.RunTerminalCommand]: ["builtin_run_terminal_command"],
    [BuiltInToolNames.GrepSearch]: ["builtin_grep_search"],
    [BuiltInToolNames.FileGlobSearch]: ["builtin_file_glob_search"],
    [BuiltInToolNames.SearchWeb]: ["builtin_search_web"],
    [BuiltInToolNames.LSTool]: ["builtin_ls"],
    [BuiltInToolNames.CreateRuleBlock]: ["builtin_create_rule_block"],
    [BuiltInToolNames.RequestRule]: ["builtin_request_rule"],
    [BuiltInToolNames.FetchUrlContent]: ["builtin_fetch_url_content"],
    [BuiltInToolNames.CodebaseTool]: ["builtin_codebase"],
  };
  const persistedRedux = localStorage.getItem("persist:root");
  if (persistedRedux !== null && persistedRedux !== "") {
    // localStorage の旧形式は外部入力のため、unknown で受けて形を検証する
    const persisted: unknown = JSON.parse(persistedRedux);
    const uiState =
      typeof persisted === "object" && persisted !== null
        ? (persisted as Record<string, unknown>).ui
        : undefined;
    if (typeof uiState === "string" && uiState !== "") {
      const parsedUi: unknown = JSON.parse(uiState);
      const parsedSettings =
        typeof parsedUi === "object" && parsedUi !== null
          ? (parsedUi as Record<string, unknown>).toolSettings
          : undefined;
      if (typeof parsedSettings === "object" && parsedSettings !== null) {
        const settings = parsedSettings as Record<string, unknown>;
        let migratedToolSettings = 0;
        Object.entries(toFromMap).forEach(([newToolName, oldToolNames]) => {
          for (const tool of oldToolNames) {
            const policy = validPolicyValues.find(
              (value) => value === settings[tool],
            );
            if (tool in settings && policy !== undefined) {
              dispatch(
                setToolPolicy({
                  toolName: newToolName,
                  policy,
                }),
              );
              dispatch(clearToolPolicy(tool));
              migratedToolSettings++;
            }
          }
        });
        if (migratedToolSettings > 0) {
          console.log(
            `Migrated ${migratedToolSettings} tool policies successfully.`,
          );
        }
      }
    }
  }
}

export function migrateLocalStorage(dispatch: AppDispatch) {
  migrateToolPolicies(dispatch);
}
