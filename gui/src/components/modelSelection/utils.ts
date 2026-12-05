// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export enum ModelProviderTags {
  RequiresApiKey = "APIキーが必要",
  Local = "ローカル",
  Free = "無料",
  OpenSource = "オープンソース",
}

export const MODEL_PROVIDER_TAG_COLORS = {
  [ModelProviderTags.RequiresApiKey]: "#FF0000",
  [ModelProviderTags.Local]: "#00bb00",
  [ModelProviderTags.OpenSource]: "#0033FF",
  [ModelProviderTags.Free]: "#ffff00",
};
