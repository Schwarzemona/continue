// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ProfileDescription } from "core/config/ProfileLifecycleManager";
import type React from "react";
import { createContext, use, useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { setConfigLoading } from "../redux/slices/configSlice";
import {
  selectProfiles,
  selectSelectedProfile,
} from "../redux/slices/profilesSlice";
import { IdeMessengerContext } from "./IdeMessenger";

interface AuthContextType {
  selectedProfile: ProfileDescription | null;
  profiles: ProfileDescription[] | null;
  refreshProfiles: (reason?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const dispatch = useAppDispatch();
  const ideMessenger = use(IdeMessengerContext);

  // Profiles
  const profiles = useAppSelector(selectProfiles);
  const selectedProfile = useAppSelector(selectSelectedProfile);

  const refreshProfiles = useCallback(
    async (reason?: string) => {
      try {
        dispatch(setConfigLoading(true));
        await ideMessenger.request("config/refreshProfiles", {
          reason,
        });
        ideMessenger.post("showToast", ["info", "設定を更新しました"]);
      } catch (e) {
        console.error("Failed to refresh profiles", e);
        ideMessenger.post("showToast", ["error", "設定の更新に失敗しました"]);
      } finally {
        dispatch(setConfigLoading(false));
      }
    },
    // dispatch は参照安定
    [ideMessenger, dispatch],
  );

  return (
    <AuthContext.Provider
      value={{
        selectedProfile,
        profiles: profiles ?? [],
        refreshProfiles,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = use(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
