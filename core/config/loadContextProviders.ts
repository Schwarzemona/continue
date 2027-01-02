// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  AssistantUnrolledNonNullable,
  ConfigValidationError,
} from "@continuedev/config-yaml";
import type { IContextProvider, IdeType } from "..";
import { contextProviderClassFromName } from "../context/providers";
import DocsContextProvider from "../context/providers/DocsContextProvider";
import ProblemsContextProvider from "../context/providers/ProblemsContextProvider";
import TerminalContextProvider from "../context/providers/TerminalContextProvider";

/*
    Loads context providers based on configuration
    - default providers will always be loaded, using config params if present
    - other providers will be loaded if configured

    NOTE the MCPContextProvider is added in doLoadConfig if any resources are present
*/
export function loadConfigContextProviders(
  configContext: AssistantUnrolledNonNullable["context"],
  hasDocs: boolean,
  ideType: IdeType,
): {
  providers: IContextProvider[];
  errors: ConfigValidationError[];
} {
  const providers: IContextProvider[] = [];
  const errors: ConfigValidationError[] = [];

  const defaultProviders: IContextProvider[] = [];

  // Add from config
  if (configContext) {
    for (const config of configContext) {
      const cls = contextProviderClassFromName(config.provider);
      if (!cls) {
        if (
          !defaultProviders.find((p) => p.description.title === config.provider)
        ) {
          errors.push({
            fatal: false,
            message: `Unknown context provider ${config.provider}`,
          });
        }
        continue;
      }
      // cls は abstract な BaseContextProvider の typeof。実体は具象サブクラスで、
      // コンストラクタ引数は options オブジェクト 1 つという契約で生成する
      const ProviderClass = cls as unknown as new (
        options: Record<string, unknown>,
      ) => IContextProvider;
      // params は設定由来で形が保証されないため、オブジェクトの場合だけ展開する
      const params: unknown = config.params;
      providers.push(
        new ProviderClass({
          name: config.name,
          ...(typeof params === "object" && params !== null
            ? (params as Record<string, unknown>)
            : {}),
        }),
      );
    }
  }

  // Add from defaults if not found in config
  for (const defaultProvider of defaultProviders) {
    if (
      !providers.find(
        (p) => p.description.title === defaultProvider.description.title,
      )
    ) {
      providers.push(defaultProvider);
    }
  }

  if (hasDocs && !providers.some((cp) => cp.description.title === "docs")) {
    providers.push(new DocsContextProvider({}));
  }

  // @problems and @terminal are not supported in jetbrains
  const filteredProviders = providers.filter((pv) => {
    if (ideType === "jetbrains") {
      return (
        pv.description.title !== TerminalContextProvider.description.title &&
        pv.description.title !== ProblemsContextProvider.description.title
      );
    }
    return true;
  });

  return {
    providers: filteredProviders,
    errors,
  };
}
