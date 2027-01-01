// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { SharedConfigSchema } from "core/config/sharedConfig";
import { modifyAnyConfigWithSharedConfig } from "core/config/sharedConfig";
import { use, useState } from "react";
import { Card } from "../../../components/ui/Card";
import { Toggle } from "../../../components/ui/Toggle";
import { useFontSize } from "../../../components/ui/font";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import { updateConfig } from "../../../redux/slices/configSlice";
import { setLocalStorage } from "../../../util/localStorage";
import { ConfigHeader } from "../components/ConfigHeader";
import { UserSetting } from "../components/UserSetting";

function HooksSetting({
  value,
  onChange,
}: {
  value: boolean | undefined;
  onChange: (value: boolean) => void;
}) {
  return (
    <UserSetting
      type="toggle"
      title="フックを有効化"
      description="settings.jsonに定義したフック（ツール実行前後などにコマンドを実行する仕組み）を有効にします。CLIと共通の設定です。"
      value={value ?? false}
      onChange={onChange}
    />
  );
}

export function UserSettingsSection() {
  /////// User settings section //////
  const dispatch = useAppDispatch();
  const ideMessenger = use(IdeMessengerContext);
  const config = useAppSelector((state) => state.config.config);

  const [showExperimental, setShowExperimental] = useState(false);

  function handleUpdate(sharedConfig: SharedConfigSchema) {
    // Optimistic update
    // enableHooksはsharedConfig未指定時にfalseへ上書きされるため、現在値を引き継ぐ
    const updatedConfig = modifyAnyConfigWithSharedConfig(config, {
      enableHooks: config.ui?.enableHooks ?? false,
      ...sharedConfig,
    });
    dispatch(updateConfig(updatedConfig));
    // IMPORTANT no need for model role updates (separate logic for selected model roles)
    // simply because this function won't be used to update model roles

    // Actual update to core which propagates back with config update event
    ideMessenger.post("config/updateSharedConfig", sharedConfig);
  }

  // Disable autocomplete
  const disableAutocompleteInFiles = (
    config.tabAutocompleteOptions?.disableInFiles ?? []
  ).join(", ");
  const [formDisableAutocomplete, setFormDisableAutocomplete] = useState(
    disableAutocompleteInFiles,
  );

  // Necessary so that reformatted/trimmed values don't cause dirty state
  // config 由来値の再同期は effect ではなく render 中の state 調整で行う
  const [prevDisableAutocompleteInFiles, setPrevDisableAutocompleteInFiles] =
    useState(disableAutocompleteInFiles);
  if (disableAutocompleteInFiles !== prevDisableAutocompleteInFiles) {
    setPrevDisableAutocompleteInFiles(disableAutocompleteInFiles);
    setFormDisableAutocomplete(disableAutocompleteInFiles);
  }

  // TODO defaults are in multiple places, should be consolidated and probably not explicit here
  const showSessionTabs = config.ui?.showSessionTabs ?? true;
  const continueAfterToolRejection =
    config.ui?.continueAfterToolRejection ?? false;
  const codeWrap = config.ui?.codeWrap ?? true;
  const showChatScrollbar = config.ui?.showChatScrollbar ?? true;
  const readResponseTTS = config.experimental?.readResponseTTS ?? false;
  const displayRawMarkdown = config.ui?.displayRawMarkdown ?? false;
  const disableSessionTitles = config.disableSessionTitles ?? false;
  const useCurrentFileAsContext =
    config.experimental?.useCurrentFileAsContext ?? false;
  const enableExperimentalTools =
    config.experimental?.enableExperimentalTools ?? false;
  const onlyUseSystemMessageTools =
    config.experimental?.onlyUseSystemMessageTools ?? false;
  const codebaseToolCallingOnly =
    config.experimental?.codebaseToolCallingOnly ?? false;
  const autoCompactConversation =
    config.experimental?.autoCompactConversation ?? true;
  const enterToSend = config.ui?.enterToSend ?? false;

  const useAutocompleteMultilineCompletions =
    config.tabAutocompleteOptions?.multilineCompletions ?? "auto";
  const modelTimeout = config.tabAutocompleteOptions?.modelTimeout ?? 150;
  const debounceDelay = config.tabAutocompleteOptions?.debounceDelay ?? 250;
  const fontSize = useFontSize();

  const cancelChangeDisableAutocomplete = () => {
    setFormDisableAutocomplete(disableAutocompleteInFiles);
  };
  const handleDisableAutocompleteSubmit = () => {
    handleUpdate({
      disableAutocompleteInFiles: formDisableAutocomplete
        .split(",")
        .map((val) => val.trim())
        .filter((val) => !!val),
    });
  };

  return (
    <div>
      <div className="flex flex-col">
        <ConfigHeader title="設定" />
        <div className="space-y-6">
          {/* Chat Interface Settings */}
          <div>
            <ConfigHeader title="会話" variant="sm" />
            <Card>
              <div className="flex flex-col gap-4">
                <UserSetting
                  type="toggle"
                  title="セッションタブの表示"
                  description="セッションの整理やアクセスができるセッションタブを表示します。"
                  value={showSessionTabs}
                  onChange={(value) => {
                    handleUpdate({ showSessionTabs: value });
                  }}
                />
                <UserSetting
                  type="toggle"
                  title="コードブロックの折り返し表示"
                  description="コードブロック内で長い行を横スクロールではなく折り返し表示します。"
                  value={codeWrap}
                  onChange={(value) => {
                    handleUpdate({ codeWrap: value });
                  }}
                />
                <UserSetting
                  type="toggle"
                  title="会話スクロールバーの表示"
                  description="会話ウィンドウにスクロールバーを表示します。"
                  value={showChatScrollbar}
                  onChange={(value) => {
                    handleUpdate({ showChatScrollbar: value });
                  }}
                />
                <UserSetting
                  type="toggle"
                  title="TTS出力"
                  description="LLMの応答をTTS(Text-to-Speech)で読み上げます。"
                  value={readResponseTTS}
                  onChange={(value) => {
                    handleUpdate({ readResponseTTS: value });
                  }}
                />
                <UserSetting
                  type="toggle"
                  title="自動セッションタイトル"
                  description="現在の会話モデルを使用し、最初のメッセージの後にセッションの要約タイトルを自動生成します。"
                  value={!disableSessionTitles}
                  onChange={(value) => {
                    handleUpdate({ disableSessionTitles: !value });
                  }}
                />
                <UserSetting
                  type="toggle"
                  title="マークダウンをレンダリング"
                  description="応答をプレーンテキストではなく、レンダリングして表示します。"
                  value={!displayRawMarkdown}
                  onChange={(value) => {
                    handleUpdate({ displayRawMarkdown: !value });
                  }}
                />
                <UserSetting
                  type="toggle"
                  title="会話の自動圧縮"
                  description="送信前にコンテキスト使用率が90%に達している場合、会話履歴を自動で要約・圧縮します。"
                  value={autoCompactConversation}
                  onChange={(value) => {
                    handleUpdate({ autoCompactConversation: value });
                  }}
                />
                <UserSetting
                  type="toggle"
                  title="エンターで送信"
                  description="入力欄でエンターキーにより送信します。オフの場合はCtrl+エンターで送信し、エンターでは改行します。"
                  value={enterToSend}
                  onChange={(value) => {
                    handleUpdate({ enterToSend: value });
                  }}
                />
                <HooksSetting
                  value={config.ui?.enableHooks}
                  onChange={(value) => {
                    handleUpdate({ enableHooks: value });
                  }}
                />
              </div>
            </Card>
          </div>

          {/* Appearance Settings */}
          <div>
            <ConfigHeader title="表示" variant="sm" />
            <Card>
              <div className="flex flex-col gap-4">
                <UserSetting
                  type="number"
                  title="フォントサイズ"
                  description="UIの基本フォントサイズを指定します。"
                  value={fontSize}
                  onChange={(val) => {
                    setLocalStorage("fontSize", val);
                    handleUpdate({ fontSize: val });
                  }}
                  min={7}
                  max={50}
                />
              </div>
            </Card>
          </div>

          {/* Autocomplete Settings */}
          <div>
            <ConfigHeader title="オートコンプリート" variant="sm" />
            <Card>
              <div className="flex flex-col gap-4">
                <UserSetting
                  type="select"
                  title="複数行のオートコンプリート"
                  description="オートコンプリートの複数行の補完を有効にします。"
                  value={useAutocompleteMultilineCompletions}
                  onChange={(value) => {
                    handleUpdate({
                      useAutocompleteMultilineCompletions: value as
                        "auto" | "always" | "never",
                    });
                  }}
                  options={[
                    { label: "自動", value: "auto" },
                    { label: "常時", value: "always" },
                    { label: "しない", value: "never" },
                  ]}
                />
                <UserSetting
                  type="number"
                  title="オートコンプリートのタイムアウト(ms)"
                  description="オートコンプリートのタイムアウトまでの時間（ミリ秒）を指定します。"
                  value={modelTimeout}
                  onChange={(val) => {
                    handleUpdate({ modelTimeout: val });
                  }}
                  min={100}
                  max={5000}
                />
                <UserSetting
                  type="number"
                  title="オートコンプリート開始時間(ms)"
                  description="変更後にオートコンプリートをトリガーするまでの時間（ミリ秒）を指定します。"
                  value={debounceDelay}
                  onChange={(val) => {
                    handleUpdate({ debounceDelay: val });
                  }}
                  min={0}
                  max={2500}
                />
                <UserSetting
                  type="input"
                  title="オートコンプリートを無効にするファイル"
                  description="正規表現で一致するファイルにおいてオートコンプリートを無効にする、コンマ区切りのリストを指定します"
                  placeholder="**/*.(txt,md)"
                  value={formDisableAutocomplete}
                  onChange={setFormDisableAutocomplete}
                  onSubmit={handleDisableAutocompleteSubmit}
                  onCancel={cancelChangeDisableAutocomplete}
                  isDirty={
                    formDisableAutocomplete !== disableAutocompleteInFiles
                  }
                  isValid={formDisableAutocomplete.trim() !== ""}
                />
              </div>
            </Card>
          </div>

          {/* Experimental Settings */}
          <div>
            <ConfigHeader title="実験機能" variant="sm" />
            <Card>
              <Toggle
                isOpen={showExperimental}
                onToggle={() => {
                  setShowExperimental(!showExperimental);
                }}
                title="実験機能を表示"
              >
                <div className="flex flex-col gap-x-1 gap-y-4">
                  <UserSetting
                    type="toggle"
                    title="デフォルトで現在のファイルを送付"
                    description="現在開いているファイルを、会話ごとにコンテキストとして追加します。"
                    value={useCurrentFileAsContext}
                    onChange={(value) => {
                      handleUpdate({ useCurrentFileAsContext: value });
                    }}
                  />
                  <UserSetting
                    type="toggle"
                    title="実験中ツールを使用"
                    description="現在開発中のツールを使用できます。"
                    value={enableExperimentalTools}
                    onChange={(value) => {
                      handleUpdate({ enableExperimentalTools: value });
                    }}
                  />
                  <UserSetting
                    type="toggle"
                    title="システムメッセージにツール機能を記述"
                    description="ネイティブのツール呼び出しではなく、システムメッセージにツールを記述します。"
                    value={onlyUseSystemMessageTools}
                    onChange={(value) => {
                      handleUpdate({ onlyUseSystemMessageTools: value });
                    }}
                  />
                  <UserSetting
                    type="toggle"
                    title="@Codebaseをツール呼び出しへ変更"
                    description="@codebase使用時に、現在の会話モデルで適切なツールを判定し使用するよう変更します。"
                    value={codebaseToolCallingOnly}
                    onChange={(value) => {
                      handleUpdate({ codebaseToolCallingOnly: value });
                    }}
                  />
                  <UserSetting
                    type="toggle"
                    title="却下後も生成する"
                    description="ツール呼び出しが却下された後も、生成を継続させます。"
                    value={continueAfterToolRejection}
                    onChange={(value) => {
                      handleUpdate({ continueAfterToolRejection: value });
                    }}
                  />
                </div>
              </Toggle>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
