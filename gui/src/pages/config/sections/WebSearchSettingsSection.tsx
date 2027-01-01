// File name: WebSearchSettingsSection.tsx
// © 2026 Schwarzemona All rights reserved.
import type { SharedConfigSchema } from "core/config/sharedConfig";
import { modifyAnyConfigWithSharedConfig } from "core/config/sharedConfig";
import { use, useState } from "react";
import { Card } from "../../../components/ui/Card";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import { updateConfig } from "../../../redux/slices/configSlice";
import { ConfigHeader } from "../components/ConfigHeader";
import { UserSetting } from "../components/UserSetting";

/**
 * セルフホスト型Web検索の専用ページ。
 * 設定はglobalContextのsharedConfig（webSearchUrl / webSearchQueryParam）に
 * 保存され、GUIのsearch_webツール・@webとCLIのSearchWebで共通に使われる。
 */
export function WebSearchSettingsSection() {
  const dispatch = useAppDispatch();
  const ideMessenger = use(IdeMessengerContext);
  const config = useAppSelector((state) => state.config.config);

  const savedUrl = config.experimental?.webSearchUrl ?? "";
  const savedQueryParam = config.experimental?.webSearchQueryParam ?? "";

  const [formUrl, setFormUrl] = useState(savedUrl);
  const [formQueryParam, setFormQueryParam] = useState(savedQueryParam);

  // config由来値の再同期はeffectではなくrender中のstate調整で行う
  const [prevSavedUrl, setPrevSavedUrl] = useState(savedUrl);
  if (savedUrl !== prevSavedUrl) {
    setPrevSavedUrl(savedUrl);
    setFormUrl(savedUrl);
  }
  const [prevSavedQueryParam, setPrevSavedQueryParam] =
    useState(savedQueryParam);
  if (savedQueryParam !== prevSavedQueryParam) {
    setPrevSavedQueryParam(savedQueryParam);
    setFormQueryParam(savedQueryParam);
  }

  function handleUpdate(sharedConfig: SharedConfigSchema) {
    // Optimistic update
    // enableHooksとWeb検索設定はsharedConfig未指定時に上書きされ得るため現在値を引き継ぐ
    const updatedConfig = modifyAnyConfigWithSharedConfig(config, {
      enableHooks: config.ui?.enableHooks ?? false,
      webSearchUrl: savedUrl,
      webSearchQueryParam: savedQueryParam,
      ...sharedConfig,
    });
    dispatch(updateConfig(updatedConfig));
    ideMessenger.post("config/updateSharedConfig", sharedConfig);
  }

  const isConfigured = savedUrl.trim() !== "";

  return (
    <div>
      <div className="flex flex-col">
        <ConfigHeader title="ウェブ検索" />
        <div className="mb-6">
          <h3 className="mb-0 font-semibold">
            {isConfigured ? "ウェブ検索: 設定済み" : "ウェブ検索: 未設定"}
          </h3>
          {!isConfigured && (
            <div className="text-description mt-1">
              検索サーバーのURLを設定すると、search_webツールと@webが使えるようになります。
            </div>
          )}
        </div>
        <Card>
          <div className="flex flex-col gap-4">
            <UserSetting
              type="input"
              title="検索サーバーURL"
              description="自前で用意した検索サーバーのURLを指定します。空欄にすると未設定に戻ります。CLIとも共通の設定です。"
              placeholder="https://example.com/search"
              value={formUrl}
              onChange={setFormUrl}
              onSubmit={() => {
                handleUpdate({ webSearchUrl: formUrl.trim() });
              }}
              onCancel={() => {
                setFormUrl(savedUrl);
              }}
              isDirty={formUrl !== savedUrl}
              isValid={true}
            />
            <UserSetting
              type="input"
              title="クエリのキー名"
              description="検索サーバーへPOSTするJSONで、クエリを入れるキー名です。既定は q（koboldcpp互換）で、サーバー側の仕様に合わせて query などへ変更できます。空欄の場合は q を使います。"
              placeholder="q"
              value={formQueryParam}
              onChange={setFormQueryParam}
              onSubmit={() => {
                handleUpdate({
                  webSearchQueryParam: formQueryParam.trim(),
                });
              }}
              onCancel={() => {
                setFormQueryParam(savedQueryParam);
              }}
              isDirty={formQueryParam !== savedQueryParam}
              isValid={true}
            />
          </div>
        </Card>
        <div className="text-description mt-4">
          検索サーバーには、クエリを入れたJSONをPOSTします（既定では{" "}
          {'{ "q": "検索語" }'}
          ）。サーバーは結果の配列（title / url / desc /
          content）を返す想定です。この設定はsearch_webツールと@webコンテキストプロバイダーの両方で使われ、CLIでも共通です。
        </div>
      </div>
    </div>
  );
}
