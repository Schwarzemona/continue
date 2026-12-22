// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
// Valid config tab names
export type ConfigTab =
  "models" | "rules" | "tools" | "configs" | "indexing" | "settings" | "help";

// TODO: Move all the routes here
export const ROUTES = {
  HOME: "/",
  HOME_INDEX: "/index.html",
  CONFIG: "/config",
  THEME: "/theme",
  STATS: "/stats",
  // EXAMPLE_ROUTE_WITH_PARAMS: (params: ParamsType) => `/route/${params}`,
};

// Helper function to build config URLs with tabs
export const buildConfigRoute = (tab?: ConfigTab): string => {
  return tab ? `${ROUTES.CONFIG}?tab=${tab}` : ROUTES.CONFIG;
};

// Typed config route builders for common tabs
export const CONFIG_ROUTES = {
  MODELS: buildConfigRoute("models"),
  RULES: buildConfigRoute("rules"),
  TOOLS: buildConfigRoute("tools"),
  CONFIGS: buildConfigRoute("configs"),
  INDEXING: buildConfigRoute("indexing"),
  SETTINGS: buildConfigRoute("settings"),
  HELP: buildConfigRoute("help"),
} as const;

/**
 * 会話欄(Chat)が描画されているパス。
 * 設定は会話欄の右側パネルとして併存するため /config も含む。
 * 会話関連のメッセージで設定パネルを閉じないための判定に使う。
 */
export const CHAT_VISIBLE_PATHS: ReadonlySet<string> = new Set([
  ROUTES.HOME,
  ROUTES.HOME_INDEX,
  ROUTES.CONFIG,
]);

export const isChatVisiblePath = (pathname: string): boolean =>
  CHAT_VISIBLE_PATHS.has(pathname);
