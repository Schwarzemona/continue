// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { defaultBorderRadius } from "..";
import type { ModelProviderTags } from "./utils";
import { MODEL_PROVIDER_TAG_COLORS } from "./utils";

export interface ModelProviderTagProps {
  tag: ModelProviderTags;
}

export function ModelProviderTag({ tag }: ModelProviderTagProps) {
  return (
    <span
      style={{
        fontSize: "0.9em",
        backgroundColor: `${MODEL_PROVIDER_TAG_COLORS[tag]}55`,
        color: "white",
        padding: "2px 4px",
        borderRadius: defaultBorderRadius,
        marginRight: "4px",
      }}
    >
      {tag}
    </span>
  );
}
