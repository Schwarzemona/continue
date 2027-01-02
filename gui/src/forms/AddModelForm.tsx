// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";
import { use, useCallback, useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Button, Input, StyledActionButton } from "../components";
import Alert from "../components/gui/Alert";
import ModelSelectionListbox from "../components/modelSelection/ModelSelectionListbox";
import { ModelProviderTags } from "../components/modelSelection/utils";
import { useAuth } from "../context/Auth";
import { IdeMessengerContext } from "../context/IdeMessenger";
import { completionParamsInputs } from "../pages/AddNewModel/configs/completionParamsInputs";
import {
  fetchProviderModels,
  initializeDynamicModels,
} from "../pages/AddNewModel/configs/fetchProviderModels";
import type {
  DisplayInfo,
  ModelPackage,
} from "../pages/AddNewModel/configs/models";
import type { ProviderInfo } from "../pages/AddNewModel/configs/providers";
import { providers } from "../pages/AddNewModel/configs/providers";

interface AddModelFormProps {
  onDone: () => void;
}

export function AddModelForm({ onDone }: AddModelFormProps) {
  const [selectedProvider, setSelectedProvider] = useState<ProviderInfo>(
    providers.openai,
  );
  const { selectedProfile } = useAuth();
  const [selectedModel, setSelectedModel] = useState(
    selectedProvider.packages[0],
  );
  // 入力欄はすべて文字列（register に valueAsNumber 等はない）
  const formMethods = useForm<Record<string, string | undefined>>();
  const ideMessenger = use(IdeMessengerContext);

  const [fetchedModelsList, setFetchedModelsList] = useState<ModelPackage[]>(
    [],
  );
  const [isFetchingModels, setIsFetchingModels] = useState(false);

  useEffect(() => {
    void initializeDynamicModels(ideMessenger);
    // ideMessenger は context の singleton で参照安定
  }, [ideMessenger]);

  // プロバイダー変更時の関連 state リセット。effect で props を同期せず、
  // 変更イベントハンドラ内で直接行う。
  const handleProviderChange = (match: ProviderInfo) => {
    setSelectedProvider(match);
    setFetchedModelsList([]);
    setSelectedModel(match.packages[0]);
    if (match.tags?.includes(ModelProviderTags.RequiresApiKey) !== true) {
      formMethods.setValue("apiKey", "");
    }
  };

  const handleFetchModels = useCallback(async () => {
    const apiKey = formMethods.watch("apiKey");
    const apiBase = formMethods.watch("apiBase");
    if (
      (apiKey === undefined || apiKey === "") &&
      (apiBase === undefined || apiBase === "")
    ) {
      return;
    }

    const providerAtFetchTime = selectedProvider.provider;
    setIsFetchingModels(true);
    try {
      const models = await fetchProviderModels(
        ideMessenger,
        providerAtFetchTime,
        apiKey ?? "",
        apiBase,
      );
      setFetchedModelsList((prev) =>
        selectedProvider.provider === providerAtFetchTime ? models : prev,
      );
    } catch (error) {
      console.error("Failed to fetch models:", error);
    } finally {
      setIsFetchingModels(false);
    }
  }, [ideMessenger, selectedProvider, formMethods]);

  const popularProviderTitles = [
    providers.openai.title,
    providers.anthropic?.title ?? "",
    providers.gemini?.title ?? "",
    providers["llama.cpp"]?.title ?? "",
  ];

  const allProviders = Object.entries(providers)
    .map(([, provider]) => provider)
    .filter((provider) => !!provider)
    .map((provider) => provider); // for type checking

  const popularProviders = allProviders
    .filter((provider) => popularProviderTitles.includes(provider.title))
    .sort((a, b) => a.title.localeCompare(b.title));

  const otherProviders = allProviders
    .filter((provider) => !popularProviderTitles.includes(provider.title))
    .sort((a, b) => a.title.localeCompare(b.title));

  function isDisabled() {
    if (
      selectedProvider.downloadUrl !== undefined &&
      selectedProvider.downloadUrl !== ""
    ) {
      return false;
    }

    const required = selectedProvider.collectInputFor
      ?.filter((input) => input.required === true)
      .map((input) => {
        const value = formMethods.watch(input.key);
        return value;
      });

    return (
      required?.every((value) => value !== undefined && value.length > 0) !==
      true
    );
  }

  const requiresSkPrefix =
    selectedProvider.provider === "openai" ||
    selectedProvider.provider === "anthropic";

  const apiKeyValue = formMethods.watch("apiKey");
  const apiBaseValue = formMethods.watch("apiBase");
  const apiKeyWarning =
    requiresSkPrefix &&
    apiKeyValue !== undefined &&
    apiKeyValue.length > 0 &&
    !apiKeyValue.startsWith("sk-")
      ? "APIキーは通常 sk- で始まります"
      : undefined;

  function onSubmit() {
    const apiKey = formMethods.watch("apiKey");
    const hasValidApiKey = apiKey !== undefined && apiKey !== "";

    const reqInputFields: Record<string, unknown> = {};
    for (const input of selectedProvider.collectInputFor ?? []) {
      reqInputFields[input.key] = formMethods.watch(input.key);
    }

    const model = {
      ...selectedProvider.params,
      ...selectedModel.params,
      ...reqInputFields,
      provider: selectedProvider.provider,
      underlyingProviderName: selectedProvider.provider,
      title: selectedModel.title,
      ...(hasValidApiKey ? { apiKey } : {}),
    };

    ideMessenger.post("config/addModel", { model });

    ideMessenger.post("config/openProfile", {
      profileId: "local",
    });

    if (selectedProfile) {
      ideMessenger.post("config/updateSelectedModel", {
        profileId: selectedProfile.id,
        role: "chat",
        title: model.title,
      });
    }

    formMethods.setValue("apiKey", "");
    onDone();
  }

  function onClickDownloadProvider() {
    if (
      selectedProvider.downloadUrl !== undefined &&
      selectedProvider.downloadUrl !== ""
    ) {
      ideMessenger.post("openUrl", selectedProvider.downloadUrl);
    }
  }

  return (
    <FormProvider {...formMethods}>
      <form
        onSubmit={(e) => {
          void formMethods.handleSubmit(onSubmit)(e);
        }}
      >
        <div className="mx-auto max-w-md p-6">
          <h1 className="mb-0 text-center">追加の会話モデル</h1>

          <div className="my-8 flex flex-col gap-6">
            <div>
              <label className="block font-medium">プロバイダー</label>
              <ModelSelectionListbox
                selectedProvider={selectedProvider}
                setSelectedProvider={(val: DisplayInfo) => {
                  const match = [...popularProviders, ...otherProviders].find(
                    (provider) => provider.title === val.title,
                  );
                  if (match) {
                    handleProviderChange(match);
                  }
                }}
                topOptions={popularProviders}
                otherOptions={otherProviders}
                searchPlaceholder="プロバイダーを検索……"
              />
              <span className="text-description-muted mt-1 block">
                対応プロバイダーは OpenAI、Anthropic、Google Gemini、llama.cpp
                です。他の OpenAI
                互換プロバイダーは設定ファイルにてapiBaseを追加ください。
              </span>
            </div>

            {selectedProvider.downloadUrl !== undefined &&
              selectedProvider.downloadUrl !== "" && (
                <div>
                  <label className="mb-1 block font-medium">
                    プロバイダーをインストール
                  </label>
                  <StyledActionButton onClick={onClickDownloadProvider}>
                    <p className="underline">{selectedProvider.downloadUrl}</p>
                    <ArrowTopRightOnSquareIcon width={24} height={24} />
                  </StyledActionButton>
                </div>
              )}

            {selectedProvider.apiKeyUrl !== undefined &&
              selectedProvider.apiKeyUrl !== "" && (
                <div>
                  <>
                    <label className="mb-1 block font-medium">API キー</label>
                    <Input
                      id="apiKey"
                      className={
                        apiKeyWarning ? "border-warning w-full" : "w-full"
                      }
                      type="password"
                      placeholder={`${selectedProvider.title}のAPIキーを入力してください`}
                      {...formMethods.register("apiKey")}
                    />
                    {apiKeyWarning && (
                      <span className="text-warning mt-1 block">
                        {apiKeyWarning}
                      </span>
                    )}
                    <span className="text-description-muted mt-1 block">
                      <a
                        className="cursor-pointer text-inherit underline hover:text-inherit hover:brightness-125"
                        onClick={() => {
                          if (
                            selectedProvider.apiKeyUrl !== undefined &&
                            selectedProvider.apiKeyUrl !== ""
                          ) {
                            ideMessenger.post(
                              "openUrl",
                              selectedProvider.apiKeyUrl,
                            );
                          }
                        }}
                      >
                        ここをクリック
                      </a>{" "}
                      して{selectedProvider.title}のAPIキーを作成
                    </span>
                  </>
                </div>
              )}

            <div>
              <div className="flex items-center justify-between">
                <label className="block font-medium">モデル</label>
                <button
                  type="button"
                  title="入力したAPIキーを使用して利用可能なモデルを取得します"
                  className={`cursor-pointer border-none bg-transparent p-0 ${
                    (apiKeyValue !== undefined && apiKeyValue.length > 0) ||
                    (apiBaseValue !== undefined && apiBaseValue.length > 0)
                      ? `text-description-muted hover:text-foreground`
                      : "invisible"
                  }`}
                  onClick={() => {
                    void handleFetchModels();
                  }}
                  disabled={isFetchingModels}
                >
                  <ArrowPathIcon
                    className={`h-3.5 w-3.5 ${isFetchingModels ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
              <ModelSelectionListbox
                selectedProvider={selectedModel}
                setSelectedProvider={(val: DisplayInfo) => {
                  const options =
                    Object.entries(providers).find(
                      ([, provider]) =>
                        provider?.title === selectedProvider.title,
                    )?.[1]?.packages ?? [];
                  const allOptions = [...options, ...fetchedModelsList];
                  const match = allOptions.find(
                    (option) => option.title === val.title,
                  );
                  if (match) {
                    setSelectedModel(match);
                  }
                }}
                topOptions={(() => {
                  const providerInfo = Object.entries(providers).find(
                    ([, provider]) =>
                      provider?.title === selectedProvider.title,
                  )?.[1];
                  return (
                    providerInfo?.popularPackages ?? providerInfo?.packages
                  );
                })()}
                otherOptions={(() => {
                  const providerInfo = Object.entries(providers).find(
                    ([, provider]) =>
                      provider?.title === selectedProvider.title,
                  )?.[1];
                  const popularPackages = providerInfo?.popularPackages;
                  const allPackages = providerInfo?.packages;
                  const staticOther =
                    popularPackages && allPackages
                      ? allPackages.filter(
                          (p) =>
                            !new Set(popularPackages.map((pp) => pp.title)).has(
                              p.title,
                            ),
                        )
                      : undefined;
                  // Merge dynamically fetched models (deduplicated)
                  if (fetchedModelsList.length > 0) {
                    const existingTitles = new Set(
                      (providerInfo?.packages ?? []).map((p) => p.title),
                    );
                    const newModels = fetchedModelsList.filter(
                      (m) => !existingTitles.has(m.title),
                    );
                    return [...(staticOther ?? []), ...newModels];
                  }
                  return staticOther;
                })()}
                otherOptionsLabel="追加のモデル"
              />
            </div>

            {selectedModel.params.model.startsWith("codestral") && (
              <div className="my-2">
                <Alert>
                  <p className="m-0 font-bold">Codestral API キー</p>
                  <p className="m-0 mt-1">
                    Codestralは、他のMistralモデルとは異なるAPIキーを必要とすることにご注意ください。
                  </p>
                </Alert>
              </div>
            )}

            {selectedProvider.collectInputFor
              ?.filter(
                (field) =>
                  !Object.values(completionParamsInputs).some(
                    (input) => input.key === field.key,
                  ) &&
                  field.required === true &&
                  field.key !== "apiKey",
              )
              .map((field) => (
                <div key={field.key}>
                  <>
                    <label className="mb-1 block font-medium">
                      {field.label}
                    </label>
                    <Input
                      id={field.key}
                      className="w-full"
                      defaultValue={field.defaultValue}
                      placeholder={`${field.placeholder}`}
                      {...formMethods.register(field.key)}
                    />
                  </>
                </div>
              ))}
          </div>

          <div className="mt-4 w-full">
            <Button type="submit" className="w-full" disabled={isDisabled()}>
              接続
            </Button>

            <span className="text-description-muted block w-full text-center">
              <span
                className="cursor-pointer underline hover:brightness-125"
                onClick={() => {
                  ideMessenger.post("config/openProfile", {
                    profileId: undefined,
                  });
                }}
              >
                設定ファイル
              </span>
              を開く
            </span>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}

export default AddModelForm;
