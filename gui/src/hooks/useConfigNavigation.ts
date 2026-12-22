// File name: useConfigNavigation.ts
// © 2026 Schwarzemona All rights reserved.
import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { buildConfigRoute, ROUTES, type ConfigTab } from "../util/navigation";

/** 既定タブ(ConfigPage の既定値と一致させる) */
const DEFAULT_CONFIG_TAB = "settings";

/**
 * 設定パネル(会話欄右側の枠)を開くボタンをトグルとして扱うための遷移ヘルパー。
 * 同じカテゴリのボタンを再押下すれば閉じ、別カテゴリのボタンはそのまま切り替える。
 */
export function useConfigNavigation() {
  const navigate = useNavigate();
  const location = useLocation();

  const toggleConfig = useCallback(
    (tab?: ConfigTab) => {
      if (location.pathname === ROUTES.CONFIG) {
        const activeTab =
          new URLSearchParams(location.search).get("tab") ?? DEFAULT_CONFIG_TAB;
        // 既定タブで開いている場合に tab 省略で押したのも「同じボタン」扱い
        const requestedTab = tab ?? DEFAULT_CONFIG_TAB;
        if (requestedTab === activeTab) {
          void navigate(ROUTES.HOME);
          return;
        }
      }
      void navigate(buildConfigRoute(tab));
    },
    [location.pathname, location.search, navigate],
  );

  return { toggleConfig };
}
