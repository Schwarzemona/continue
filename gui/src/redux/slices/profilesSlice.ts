// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { PayloadAction } from "@reduxjs/toolkit";
import { createSlice } from "@reduxjs/toolkit";
import type { SlashCommandDescWithSource } from "core";
import type { ProfileDescription } from "core/config/ProfileLifecycleManager";

const DEFAULT_SLASH_COMMANDS_BOOKMARKS_COUNT = 5;

const INITIAL_PREFERENCES_STATE: PreferencesState = {
  bookmarkedSlashCommands: [],
};

export interface PreferencesState {
  bookmarkedSlashCommands: string[];
}

export interface ProfilesState {
  profiles: ProfileDescription[];
  selectedProfileId: string | null;
  preferencesByProfileId: Record<string, PreferencesState>;
}

export const INITIAL_PROFILES_STATE: ProfilesState = {
  preferencesByProfileId: {},
  selectedProfileId: null,
  profiles: [
    {
      title: "設定",
      id: "local",
      errors: [],
      uri: "",
      iconUrl: "",
      fullSlug: {
        ownerSlug: "",
        packageSlug: "",
        versionSlug: "",
      },
    },
  ],
};

export const profilesSlice = createSlice({
  name: "profiles",
  initialState: INITIAL_PROFILES_STATE,
  reducers: {
    setSelectedProfile: (state, { payload }: PayloadAction<string | null>) => {
      state.selectedProfileId = payload;
    },
    setProfiles: (state, { payload }: PayloadAction<ProfileDescription[]>) => {
      state.profiles = payload;
    },
    initializeProfilePreferences: (
      state,
      action: PayloadAction<{
        profileId: string;
        defaultSlashCommands?: SlashCommandDescWithSource[];
      }>,
    ) => {
      const { profileId, defaultSlashCommands = [] } = action.payload;
      const defaultSlashCommandNames = defaultSlashCommands.map(
        (cmd) => cmd.name,
      );

      // First ensure all profile preferences are complete to handle
      // the case where a new preference has been added since last load
      Object.keys(state.preferencesByProfileId).forEach((pid) => {
        state.preferencesByProfileId[pid] = {
          ...INITIAL_PREFERENCES_STATE,
          ...state.preferencesByProfileId[pid],
        };
      });

      // Then initialize preferences for the new profile if needed
      if (!Object.hasOwn(state.preferencesByProfileId, profileId)) {
        state.preferencesByProfileId[profileId] = {
          bookmarkedSlashCommands: defaultSlashCommandNames.slice(
            0,
            DEFAULT_SLASH_COMMANDS_BOOKMARKS_COUNT,
          ),
        };
      }
    },
    bookmarkSlashCommand: (
      state,
      action: PayloadAction<{ commandName: string }>,
    ) => {
      const { commandName } = action.payload;
      const selectedProfileId = state.selectedProfileId ?? "";
      if (!Object.hasOwn(state.preferencesByProfileId, selectedProfileId)) {
        return;
      }
      const preferences = state.preferencesByProfileId[selectedProfileId];

      if (!preferences.bookmarkedSlashCommands.includes(commandName)) {
        preferences.bookmarkedSlashCommands.push(commandName);
      }
    },
    unbookmarkSlashCommand: (
      state,
      action: PayloadAction<{ commandName: string }>,
    ) => {
      const { commandName } = action.payload;
      const profileId = state.selectedProfileId;

      if (profileId === null || profileId === "") return;

      if (!Object.hasOwn(state.preferencesByProfileId, profileId)) return;
      const preferences = state.preferencesByProfileId[profileId];

      preferences.bookmarkedSlashCommands =
        preferences.bookmarkedSlashCommands.filter(
          (cmd) => cmd !== commandName,
        );
    },
  },
  selectors: {
    selectSelectedProfile: (state) => {
      return (
        state.profiles.find(
          (profile) => profile.id === state.selectedProfileId,
        ) ?? null
      );
    },

    selectProfiles: (state) => {
      return state.profiles;
    },

    selectBookmarkedSlashCommands: (state) => {
      if (state.selectedProfileId === null || state.selectedProfileId === "")
        return [];
      return Object.hasOwn(
        state.preferencesByProfileId,
        state.selectedProfileId,
      )
        ? state.preferencesByProfileId[state.selectedProfileId]
            .bookmarkedSlashCommands
        : [];
    },

    selectPreferencesByProfileId: (state) => state.preferencesByProfileId,
  },
});

export const {
  setSelectedProfile,
  bookmarkSlashCommand,
  unbookmarkSlashCommand,
  initializeProfilePreferences,
  setProfiles,
} = profilesSlice.actions;

export const {
  selectSelectedProfile,
  selectProfiles,
  selectBookmarkedSlashCommands,
  selectPreferencesByProfileId,
} = profilesSlice.selectors;

export const { reducer: profilesReducer } = profilesSlice;
