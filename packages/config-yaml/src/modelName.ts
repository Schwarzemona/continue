// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export interface ProxyModelName {
  ownerSlug: string;
  packageSlug: string;
  provider: string;
  model: string;
}

export function parseProxyModelName(modelName: string): ProxyModelName {
  const parts = modelName.split("/");

  const [ownerSlug, packageSlug, provider, ...modelParts] = parts;
  const model = modelParts.join("/");

  if (!provider || !model) {
    throw new Error("モデル形式が無効です");
  }

  return { provider, model, ownerSlug, packageSlug };
}
