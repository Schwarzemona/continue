// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type React from "react";
import { createContext, use, useEffect, useState } from "react";
import { getLocalStorage } from "../util/localStorage";

interface LocalStorageType {
  fontSize: number;
}

const DEFAULT_LOCAL_STORAGE: LocalStorageType = {
  fontSize: 14,
};

const LocalStorageContext = createContext<LocalStorageType>(
  DEFAULT_LOCAL_STORAGE,
);

export const LocalStorageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  // 初期値は lazy initializer で localStorage から読み出す（マウント時の同期 setState を避ける）
  const [values, setValues] = useState<LocalStorageType>(() => ({
    fontSize: getLocalStorage("fontSize") ?? 14,
  }));

  // Helper function to sync state with localStorage
  const syncWithLocalStorage = () => {
    const fontSize = getLocalStorage("fontSize") ?? 14;

    setValues((prev) => ({
      ...prev,
      fontSize,
    }));
  };

  // Listen for current tab changes using CustomEvent
  useEffect(() => {
    const handleLocalStorageChange = (
      event: CustomEvent<{ key?: unknown } | null>,
    ) => {
      if (event.detail?.key === "fontSize") {
        syncWithLocalStorage();
      }
    };

    window.addEventListener(
      "localStorageChange",
      handleLocalStorageChange as EventListener,
    );

    return () => {
      window.removeEventListener(
        "localStorageChange",
        handleLocalStorageChange as EventListener,
      );
    };
  }, []);

  return <LocalStorageContext value={values}>{children}</LocalStorageContext>;
};

export const useLocalStorage = () => {
  const context = use(LocalStorageContext);
  return context;
};
