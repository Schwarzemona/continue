// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { Cog6ToothIcon } from "@heroicons/react/24/outline";
import { use } from "react";
import { AssistantIcon } from "../../../components/AssistantAndOrgListbox/AssistantIcon";
import { ToolTip } from "../../../components/gui/Tooltip";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Divider } from "../../../components/ui/Divider";
import { EmptyState } from "../../../components/ui/EmptyState";
import { useAuth } from "../../../context/Auth";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppSelector } from "../../../redux/hooks";
import { ConfigHeader } from "../components/ConfigHeader";

export function ConfigsSection() {
  const { profiles, selectedProfile } = useAuth();
  const ideMessenger = use(IdeMessengerContext);
  const configError = useAppSelector((state) => state.config.configError);

  function handleAddConfig() {
    void ideMessenger.request("config/newAssistantFile", undefined);
  }

  function handleConfigureAgent(profileId: string) {
    ideMessenger.post("config/openProfile", { profileId });
  }

  return (
    <>
      <ConfigHeader
        title="設定ファイル"
        onAddClick={handleAddConfig}
        addButtonTooltip="設定を追加"
      />

      <Card>
        {profiles && profiles.length > 0 ? (
          profiles.map((profile, index) => {
            const isSelected = profile.id === selectedProfile?.id;
            const errors = isSelected ? configError : profile.errors;
            const hasFatalErrors = errors?.some((error) => error.fatal);
            const hasErrors = errors !== undefined && errors.length > 0;
            return (
              <div key={profile.id}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-3">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center">
                      <AssistantIcon assistant={profile} />
                    </div>
                    <div className="flex flex-1 flex-col gap-2">
                      <h3
                        className={`my-2 font-medium ${
                          hasFatalErrors === true
                            ? "text-error"
                            : hasErrors
                              ? "text-yellow-500"
                              : ""
                        }`}
                      >
                        {profile.title}
                      </h3>
                      {errors && errors.length > 0 && (
                        <div className="space-y-1 overflow-hidden">
                          {errors.map((error, errorIndex) => (
                            <div
                              onClick={(e) => {
                                if (
                                  error.uri !== undefined &&
                                  error.uri !== ""
                                ) {
                                  e.stopPropagation();
                                  ideMessenger.post("openFile", {
                                    path: error.uri,
                                  });
                                }
                              }}
                              // 設定検証エラーに一意 id はない（同一 message が重複しうる）。
                              // リストは整体再計算のため index キーが安全（意図的）。
                              // eslint-disable-next-line @eslint-react/no-array-index-key -- error entries can duplicate, no stable id
                              key={errorIndex}
                              className={`${
                                error.fatal
                                  ? "bg-error/10 text-error"
                                  : "bg-yellow-500/10 text-yellow-500"
                              } rounded border border-solid border-transparent px-2 py-1 break-all ${error.uri !== undefined && error.uri !== "" ? `cursor-pointer ${error.fatal ? "hover:border-error" : "hover:border-yellow-500"}` : ""}`}
                            >
                              {error.message.split("\n")[0]}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <ToolTip content="構成を開く">
                    <Button
                      onClick={() => {
                        handleConfigureAgent(profile.id);
                      }}
                      variant="ghost"
                      size="sm"
                      className="text-description-muted hover:enabled:text-foreground my-0 h-6 w-6 p-0"
                    >
                      <Cog6ToothIcon className="h-4 w-4 shrink-0" />
                    </Button>
                  </ToolTip>
                </div>
                {index < profiles.length - 1 && <Divider />}
              </div>
            );
          })
        ) : (
          <EmptyState message="エージェントが設定されていません。「+」ボタンをクリックするとエージェントを追加できます。" />
        )}
      </Card>
    </>
  );
}
