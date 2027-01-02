// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigYaml } from "@continuedev/config-yaml";
import { parseConfigYaml } from "@continuedev/config-yaml";
import {
  ArrowPathIcon,
  ChevronDownIcon,
  CircleStackIcon,
  CommandLineIcon,
  EllipsisVerticalIcon,
  GlobeAltIcon,
  PencilIcon,
  PlayCircleIcon,
  StopCircleIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";
import type { MCPConnectionStatus, MCPServerStatus, Tool } from "core";
import { BUILT_IN_GROUP_NAME } from "core/tools/builtIn";
import DOMPurify from "dompurify";
import { use, useMemo, useState } from "react";
import Alert from "../../../components/gui/Alert";
import { ToolTip } from "../../../components/gui/Tooltip";
import { useEditBlock } from "../../../components/mainInput/Lump/useEditBlock";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "../../../components/ui/Listbox";
import { useAuth } from "../../../context/Auth";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import { updateConfig } from "../../../redux/slices/configSlice";
import { ConfigHeader } from "../components/ConfigHeader";
import { ToolPoliciesGroup } from "../components/ToolPoliciesGroup";

interface MCPServerStatusProps {
  allToolsOff: boolean;
  server: MCPServerStatus;
  serverFromYaml?: NonNullable<ConfigYaml["mcpServers"]>[number];
  duplicateDetection: Record<string, boolean>;
}

// 未知の status が来た場合のフォールバック（?? "Error"）を残すため Partial で受ける
const ServerStatusTooltip: Partial<Record<MCPConnectionStatus, string>> = {
  connected: "アクティブ",
  connecting: "接続中",
  "not-connected": "非アクティブ",
  disabled: "オフ",
  authenticating: "認証中",
  error: "エラー",
};

const ServerStatusColor: Partial<Record<MCPConnectionStatus, string>> = {
  connected: "bg-success",
  connecting: "bg-warning",
  "not-connected": "bg-description-muted",
  disabled: "bg-description-muted",
  authenticating: "bg-warning",
  error: "bg-error",
};

interface ResourceRowProps {
  title: string;
  items:
    | MCPServerStatus["prompts"]
    | MCPServerStatus["resources"]
    | MCPServerStatus["resourceTemplates"];
  icon: React.ReactNode;
  isExpanded: boolean;
  onToggle: () => void;
}

function ResourceRow({
  title,
  items,
  icon,
  isExpanded,
  onToggle,
}: ResourceRowProps) {
  const hasItems = items.length > 0;

  return (
    <div>
      <div
        className="hover:bg-opacity-5 mx-2 flex cursor-pointer items-center justify-between rounded hover:bg-gray-50"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3">
          <ChevronDownIcon
            className={`text-description h-3 w-3 transition-transform ${isExpanded ? "rotate-180" : ""}`}
          />
          <div className="flex items-center gap-2">
            {icon}
            <span className="">{title}</span>
            <div className="flex h-5 w-5 items-center justify-center rounded-md bg-gray-600 px-0.5 font-medium text-white">
              {items.length}
            </div>
          </div>
        </div>
      </div>

      {isExpanded && (
        <div className="mx-2 my-2 mb-3">
          {hasItems ? (
            <div className="space-y-1">
              {items.map((item) => {
                return (
                  <div
                    key={item.name}
                    className="bg-opacity-5 text-description rounded bg-gray-50 px-2 py-1"
                  >
                    <code>{item.name}</code>
                    {item.description !== undefined &&
                      item.description !== "" && (
                        <div className="mt-1 text-gray-500">
                          {item.description}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-gray-500 italic">{title}は利用できません</div>
          )}
        </div>
      )}
    </div>
  );
}

function MCPServerPreview({
  server,
  serverFromYaml,
  allToolsOff,
  duplicateDetection,
}: MCPServerStatusProps) {
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({});
  const ideMessenger = use(IdeMessengerContext);
  const config = useAppSelector((store) => store.config.config);
  const editBlock = useEditBlock();

  const dispatch = useAppDispatch();
  const updateMCPServerStatus = (status: MCPServerStatus["status"]) => {
    // optimistic config update
    dispatch(
      updateConfig({
        ...config,
        mcpServerStatuses: config.mcpServerStatuses.map((s) =>
          s.id === server.id
            ? {
                ...s,
                status,
              }
            : s,
        ),
      }),
    );
  };

  const onAuthenticate = async () => {
    if ("url" in server) {
      updateMCPServerStatus("authenticating");
      await ideMessenger.request("mcp/startAuthentication", {
        serverId: server.id,
        serverUrl: server.url,
      });
    }
  };

  const onRemoveAuth = async () => {
    if ("url" in server) {
      updateMCPServerStatus("authenticating");
      await ideMessenger.request("mcp/removeAuthentication", {
        serverId: server.id,
        serverUrl: server.url,
      });
    }
  };

  const onRefresh = async () => {
    updateMCPServerStatus("connecting");
    if (server.status === "disabled") {
      await ideMessenger.request("mcp/setServerEnabled", {
        id: server.id,
        enabled: true,
      });
    } else {
      await ideMessenger.request("mcp/reloadServer", {
        id: server.id,
      });
    }
  };

  const onDisconnect = async () => {
    // status更新とツール除外を単一のdispatchで行う。
    // dispatchを分けると、後のdispatchがレンダリング時点の古いconfigをスプレッドして
    // optimisticな "disabled" を "connected" に書き戻し、GUI上は接続済みのままになる。
    // その状態だと「再接続」が mcp/reloadServer 経路(コア側では "disabled" で no-op)に
    // 流れ、2回押すまで繋がらなかった。
    dispatch(
      updateConfig({
        ...config,
        mcpServerStatuses: config.mcpServerStatuses.map((s) =>
          s.id === server.id ? { ...s, status: "disabled" as const } : s,
        ),
        tools: (config.tools as Tool[]).filter(
          (tool) => tool.group !== server.id,
        ),
      }),
    );
    await ideMessenger.request("mcp/setServerEnabled", {
      id: server.id,
      enabled: false,
    });
  };

  // 型上は必須だが、欠けた status が来ても描画が落ちないよう undefined を含めて受ける
  const serverErrors = server.errors as string[] | undefined;
  const serverInfos = server.infos as string[] | undefined;

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  return (
    <div className="">
      <div className="flex items-center justify-between py-1">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h3 className="my-0 font-medium">{server.name}</h3>
              <ToolTip content={ServerStatusTooltip[server.status] ?? "Error"}>
                <div
                  className={`h-2 w-2 shrink-0 rounded-full ${ServerStatusColor[server.status] ?? "bg-error"}`}
                />
              </ToolTip>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {server.isProtectedResource &&
            "url" in server &&
            server.status !== "connected" && (
              <ToolTip
                content={
                  server.status === "error"
                    ? "Authenticate"
                    : server.status === "authenticating"
                      ? "Authenticating..."
                      : "Remove authentication"
                }
              >
                <Button
                  onClick={
                    server.status === "error"
                      ? () => {
                          void onAuthenticate();
                        }
                      : server.status === "authenticating"
                        ? undefined
                        : () => {
                            void onRemoveAuth();
                          }
                  }
                  variant="ghost"
                  size="sm"
                  className="text-description-muted hover:enabled:text-foreground my-0 h-6 w-6 p-0 pt-0.5"
                  disabled={server.status === "authenticating"}
                >
                  {server.status === "authenticating" ? (
                    <GlobeAltIcon className="animate-spin-slow h-4 w-4 shrink-0" />
                  ) : (
                    <UserCircleIcon className="h-4 w-4 shrink-0" />
                  )}
                </Button>
              </ToolTip>
            )}
          <Listbox>
            <ListboxButton>
              <EllipsisVerticalIcon className="h-4 w-4 shrink-0" />
            </ListboxButton>
            <ListboxOptions className="min-w-fit" anchor="bottom end">
              {server.isProtectedResource && server.status === "connected" && (
                <ListboxOption
                  value="remove auth"
                  onClick={onRemoveAuth}
                  className="justify-start gap-x-1.5"
                >
                  <UserCircleIcon className="h-4 w-4 shrink-0" />
                  ログアウト
                </ListboxOption>
              )}

              <ListboxOption
                value="edit mcp"
                className="justify-start gap-x-1.5"
                onClick={() => {
                  editBlock(
                    serverFromYaml && "uses" in serverFromYaml
                      ? serverFromYaml.uses
                      : undefined,
                    server.sourceFile,
                  );
                }}
              >
                <PencilIcon className={"h-3.5 w-3.5 shrink-0 cursor-pointer"} />
                編集
              </ListboxOption>

              {server.status === "connected" && (
                <ListboxOption
                  value="disconnect"
                  onClick={onDisconnect}
                  className="justify-start gap-x-1.5"
                >
                  <StopCircleIcon className="h-4 w-4 shrink-0" />
                  切断
                </ListboxOption>
              )}

              {server.status !== "connecting" &&
                server.status !== "disabled" && (
                  <ListboxOption
                    value="reconnect"
                    onClick={onRefresh}
                    className="justify-start gap-x-1.5"
                  >
                    <PlayCircleIcon className="h-4 w-4 shrink-0" />
                    再接続
                  </ListboxOption>
                )}
              {server.status !== "connecting" &&
                server.status === "disabled" && (
                  <ListboxOption
                    value="connect"
                    onClick={onRefresh}
                    className="justify-start gap-x-1.5"
                  >
                    <ArrowPathIcon className="h-4 w-4 shrink-0" />
                    接続
                  </ListboxOption>
                )}
            </ListboxOptions>
          </Listbox>
        </div>
      </div>

      {/* Individual resource rows */}
      <div className="mt-1">
        <ToolPoliciesGroup
          showIcon={true}
          groupName={server.name}
          displayName={"ツール"}
          allToolsOff={allToolsOff}
          duplicateDetection={duplicateDetection}
        />
        {server.prompts.length > 0 && (
          <ResourceRow
            title="プロンプト"
            items={server.prompts}
            icon={
              <CommandLineIcon className="text-description h-4 w-4 shrink-0" />
            }
            isExpanded={!!expandedSections[`${server.id}-prompts`]}
            onToggle={() => {
              toggleSection(`${server.id}-prompts`);
            }}
          />
        )}
        {(server.resources.length > 0 ||
          server.resourceTemplates.length > 0) && (
          <ResourceRow
            title="リソース"
            items={[...server.resources, ...server.resourceTemplates]}
            icon={
              <CircleStackIcon className="text-description h-4 w-4 shrink-0" />
            }
            isExpanded={!!expandedSections[`${server.id}-resources`]}
            onToggle={() => {
              toggleSection(`${server.id}-resources`);
            }}
          />
        )}
      </div>

      {/* Error display below expandable section */}
      {serverErrors !== undefined && serverErrors.length > 0 && (
        <div className="mt-3 space-y-2">
          {serverErrors.map((error, errorIndex) => (
            <Alert
              // MCP サーバーのエラー文字列に一意 id はない（同一文が重複しうる）。
              // リストは整体更新のため index キーが安全（意図的）。
              // eslint-disable-next-line @eslint-react/no-array-index-key -- error strings can duplicate
              key={errorIndex}
              type="error"
              size="sm"
              className="cursor-pointer transition-all hover:underline"
              onClick={() =>
                void ideMessenger.ide.showVirtualFile(server.name, error)
              }
            >
              <span className="">
                {error.length > 150 ? `${error.substring(0, 150)}...` : error}
              </span>
            </Alert>
          ))}
        </div>
      )}

      {serverInfos !== undefined && serverInfos.length > 0 && (
        <div className="mt-3 space-y-2">
          {serverInfos.map((info, infoIndex) => (
            <Alert
              // MCP サーバーの info 文字列に一意 id はない（同一文が重複しうる）。
              // リストは整体更新のため index キーが安全（意図的）。
              // eslint-disable-next-line @eslint-react/no-array-index-key -- info strings can duplicate
              key={infoIndex}
              type="info"
              size="sm"
              className="transition-all"
              onClick={() =>
                void ideMessenger.ide.showVirtualFile(server.name, info)
              }
            >
              <span
                className=""
                // MCP サーバーの info 文字列。未検証の入力のため DOMPurify で
                // サニタイズした上で innerHTML 描画する（意図的）。
                // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- sanitized with DOMPurify
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(info) }}
              />
            </Alert>
          ))}
        </div>
      )}
    </div>
  );
}

export function ToolsSection() {
  const availableTools = useAppSelector(
    (state) => state.config.config.tools as Tool[],
  );

  const mode = useAppSelector((store) => store.session.mode);
  const servers = useAppSelector(
    (store) => store.config.config.mcpServerStatuses,
  );
  const { selectedProfile } = useAuth();
  const ideMessenger = use(IdeMessengerContext);
  const disableMcp = false as boolean;

  const duplicateDetection = useMemo(() => {
    const counts: Record<string, number> = {};
    availableTools.forEach((tool) => {
      const name = tool.function.name;
      // Record の添字アクセスは未登録時に undefined を返す（型は含まない）
      const current = counts[name] as number | undefined;
      counts[name] = (current ?? 0) + 1;
    });
    return Object.fromEntries(
      Object.entries(counts).map(([k, v]) => [k, v > 1]),
    );
  }, [availableTools]);

  const mergedBlocks = useMemo(() => {
    const parsed =
      selectedProfile?.rawYaml !== undefined && selectedProfile.rawYaml !== ""
        ? parseConfigYaml(selectedProfile.rawYaml)
        : undefined;

    // Create a map of YAML servers keyed by name for stable matching
    const yamlServersByName = new Map(
      parsed?.mcpServers
        ?.filter(
          (server): server is typeof server & { name: string } =>
            "name" in server,
        )
        .map((server) => [server.name, server]) ?? [],
    );

    return servers.map((doc: MCPServerStatus) => ({
      block: doc,
      blockFromYaml: yamlServersByName.get(doc.name),
    }));
  }, [servers, selectedProfile]);

  const handleAddMcpServer = () => {
    void ideMessenger.request("config/addLocalWorkspaceBlock", {
      blockType: "mcpServers",
    });
  };

  const allToolsOff = useMemo(() => {
    return mode === "chat";
  }, [mode]);

  const availableToolsMessage =
    mode === "chat"
      ? "会話モードでは全てのツールが無効になっています。ツールを使用するには、計画モードまたは自律モードに切り替えてください。"
      : mode === "plan"
        ? "計画モードでは読み取り専用ツールのみ使用可能です。"
        : "";

  return (
    <>
      <ConfigHeader
        title="ツール"
        subtext="MCPサーバーとツールの管理"
        className="mb-2"
      />
      {!!availableToolsMessage && (
        <div className="mb-4">
          <Alert type="info" size="sm">
            <span className="italic">{availableToolsMessage}</span>
          </Alert>
        </div>
      )}
      <div className="mb-4 space-y-6">
        <ToolPoliciesGroup
          showIcon={false}
          groupName={BUILT_IN_GROUP_NAME}
          displayName={"ビルドインツール"}
          allToolsOff={allToolsOff}
          duplicateDetection={duplicateDetection}
        />
        <ConfigHeader
          className="pr-2"
          title="MCPサーバー"
          variant="sm"
          onAddClick={handleAddMcpServer}
          addButtonTooltip="MCPを追加"
          showAddButton={!disableMcp}
        />
        {disableMcp ? (
          <Card>
            <EmptyState message="組織内でMCPサーバーが無効になっています。" />
          </Card>
        ) : (
          <>
            {mode === "chat" && (
              <Alert type="info" size="sm">
                <span className="italic">
                  会話モードではすべてのMCPが無効になっています。MCPを使用するには、計画モードまたは自律モードに切り替えてください。
                </span>
              </Alert>
            )}
            {mergedBlocks.length > 0 ? (
              mergedBlocks.map(({ block, blockFromYaml }) => (
                <MCPServerPreview
                  key={block.name}
                  server={block}
                  serverFromYaml={blockFromYaml}
                  allToolsOff={allToolsOff}
                  duplicateDetection={duplicateDetection}
                />
              ))
            ) : (
              <Card>
                <EmptyState message="MCPサーバーが設定されていません。「+」ボタンをクリックすると、サーバーを追加できます。" />
              </Card>
            )}
          </>
        )}
      </div>
    </>
  );
}
