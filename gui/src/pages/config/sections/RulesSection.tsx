// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { parseConfigYaml } from "@continuedev/config-yaml";
import {
  ArrowsPointingOutIcon,
  BookmarkIcon as BookmarkOutline,
  EyeIcon,
  PencilIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { BookmarkIcon as BookmarkSolid } from "@heroicons/react/24/solid";
import type {
  BrowserSerializedContinueConfig,
  RuleSource,
  RuleWithSource,
  SlashCommandDescWithSource,
} from "core";
import {
  DEFAULT_AGENT_SYSTEM_MESSAGE,
  DEFAULT_CHAT_SYSTEM_MESSAGE,
  DEFAULT_PLAN_SYSTEM_MESSAGE,
} from "core/llm/defaultSystemMessages";
import { getRuleDisplayName } from "core/llm/rules/rules-utils";
import { use, useMemo, useState } from "react";
import { DropdownButton } from "../../../components/DropdownButton";
import AddRuleDialog from "../../../components/dialogs/AddRuleDialog";
import ConfirmationDialog from "../../../components/dialogs/ConfirmationDialog";
import HeaderButtonWithToolTip from "../../../components/gui/HeaderButtonWithToolTip";
import Switch from "../../../components/gui/Switch";
import {
  useEditBlock,
  useOpenRule,
} from "../../../components/mainInput/Lump/useEditBlock";
import { useMainEditor } from "../../../components/mainInput/TipTapEditor/MainEditorProvider";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { useAuth } from "../../../context/Auth";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useBookmarkedSlashCommands } from "../../../hooks/useBookmarkedSlashCommands";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import {
  DEFAULT_RULE_SETTING,
  type RulePolicy,
  setDialogMessage,
  setShowDialog,
  toggleRuleSetting,
} from "../../../redux/slices/uiSlice";
import { fontSize } from "../../../util";
import { ConfigHeader } from "../components/ConfigHeader";

interface PromptCommandWithSlug extends SlashCommandDescWithSource {
  slug?: string;
}

interface PromptRowProps {
  prompt: PromptCommandWithSlug;
  isBookmarked: boolean;
  setIsBookmarked: (isBookmarked: boolean) => void;
  onEdit?: () => void;
}

/**
 * Displays a single prompt row with bookmark and edit controls
 */
function PromptRow({
  prompt,
  isBookmarked,
  setIsBookmarked,
  onEdit,
}: PromptRowProps) {
  const { mainEditor } = useMainEditor();

  const handlePromptClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    mainEditor?.commands.insertPrompt({
      title: prompt.name,
      description: prompt.description,
      content: prompt.prompt,
    });
  };

  const handleBookmarkClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsBookmarked(!isBookmarked);
  };

  const handleEditClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onEdit) {
      onEdit();
    }
  };

  const canEdit = prompt.source !== "built-in";

  return (
    <div
      className="hover:bg-list-active hover:text-list-active-foreground flex items-center justify-between gap-3 rounded-md px-2 py-1 hover:cursor-pointer"
      onClick={handlePromptClick}
      style={{
        fontSize: fontSize(-1),
      }}
    >
      <div className="flex min-w-0 flex-col">
        <span
          className="text-vscForeground shrink-0 font-medium"
          style={{ fontSize: fontSize(0) }}
        >
          {prompt.name}
        </span>
        <span
          className="line-clamp-2 text-[11px] text-gray-400"
          style={{ fontSize: fontSize(-1) }}
        >
          {prompt.description}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {canEdit && (
          <PencilIcon
            className={`h-3 w-3 cursor-pointer text-gray-400 hover:brightness-125`}
            onClick={handleEditClick}
            aria-disabled={false}
          />
        )}
        <div
          onClick={handleBookmarkClick}
          className="cursor-pointer pt-0.5 text-gray-400 hover:brightness-125"
        >
          {isBookmarked ? (
            <BookmarkSolid className="h-3 w-3" />
          ) : (
            <BookmarkOutline className="h-3 w-3" />
          )}
        </div>
      </div>
    </div>
  );
}

interface RuleCardProps {
  rule: RuleWithSource;
}

const RuleCard: React.FC<RuleCardProps> = ({ rule }) => {
  const dispatch = useAppDispatch();
  const ideMessenger = use(IdeMessengerContext);
  const policy = useAppSelector((state): RulePolicy | undefined => {
    if (rule.name === undefined || rule.name === "") {
      return undefined;
    }
    // Record の添字アクセスは未登録時に undefined を返す（型は含まない）
    const setting = state.ui.ruleSettings[rule.name] as RulePolicy | undefined;
    return setting ?? DEFAULT_RULE_SETTING;
  });

  const isDisabled = policy === "off";
  const openRule = useOpenRule();
  const handleTogglePolicy = () => {
    if (rule.name !== undefined && rule.name !== "") {
      dispatch(toggleRuleSetting(rule.name));
    }
  };

  const title = useMemo(() => {
    return getRuleDisplayName(rule);
  }, [rule]);

  function onClickExpand() {
    dispatch(setShowDialog(true));
    dispatch(
      setDialogMessage(
        <div className="max-h-4/5 p-4">
          <h3>{title}</h3>
          <pre className="max-w-full overflow-scroll">{rule.rule}</pre>
        </div>,
      ),
    );
  }

  const handleDelete = () => {
    // rule 参照は async クロージャ内で narrow が保持されないため、
    // local const で非 null を確定させる。
    const sourceFile = rule.sourceFile;
    if (sourceFile === undefined || sourceFile === "") {
      return;
    }

    const deleteRuleFile = async () => {
      try {
        await ideMessenger.request("config/deleteRule", {
          filepath: sourceFile,
        });
      } catch (error) {
        console.error("Failed to delete rule file:", error);
      }
    };

    dispatch(
      setDialogMessage(
        <ConfirmationDialog
          title="ルール削除"
          text="このルールファイルを削除しますか？"
          confirmText="削除"
          onConfirm={() => {
            void deleteRuleFile();
          }}
        />,
      ),
    );
    dispatch(setShowDialog(true));
  };

  const canDeleteRule =
    rule.sourceFile !== undefined &&
    rule.sourceFile !== "" &&
    !["default-chat", "default-agent", "default-plan"].includes(rule.source);

  const smallFont = fontSize(0);
  const tinyFont = fontSize(-1);
  return (
    <div
      className={`border-border flex flex-col rounded-sm px-2 py-1.5 transition-colors ${isDisabled ? "opacity-50" : ""}`}
    >
      <div className="flex flex-col">
        <div className="flex flex-row justify-between gap-1">
          <span
            className={`line-clamp-2 ${isDisabled ? "text-gray-400" : "text-vsc-foreground"}`}
            style={{
              fontSize: smallFont,
            }}
          >
            {title}
          </span>
          <div className="flex flex-row items-center gap-2">
            {rule.name !== undefined &&
              rule.name !== "" &&
              policy !== undefined && (
                <div className="flex cursor-pointer flex-row items-center justify-end gap-1 px-2 py-0.5">
                  <Switch
                    isToggled={policy === "on"}
                    onToggle={() => {
                      handleTogglePolicy();
                    }}
                    size={10}
                    text=""
                  />
                </div>
              )}
            <div className="flex flex-row items-start gap-1">
              <HeaderButtonWithToolTip onClick={onClickExpand} text="拡大">
                <ArrowsPointingOutIcon className="h-3 w-3 text-gray-400" />
              </HeaderButtonWithToolTip>{" "}
              {rule.source === "default-chat" ||
              rule.source === "default-agent" ? (
                <HeaderButtonWithToolTip
                  onClick={() => {
                    openRule(rule);
                  }}
                  text="閲覧"
                >
                  <EyeIcon className="h-3 w-3 text-gray-400" />
                </HeaderButtonWithToolTip>
              ) : (
                <HeaderButtonWithToolTip
                  onClick={() => {
                    openRule(rule);
                  }}
                  text="編集"
                >
                  <PencilIcon className="h-3 w-3 text-gray-400" />
                </HeaderButtonWithToolTip>
              )}
              {canDeleteRule && (
                <HeaderButtonWithToolTip onClick={handleDelete} text="削除">
                  <TrashIcon className="h-3 w-3 text-gray-400" />
                </HeaderButtonWithToolTip>
              )}
            </div>
          </div>
        </div>

        <span
          style={{
            fontSize: tinyFont,
          }}
          className={`mt-1 line-clamp-3 ${isDisabled ? "text-gray-500" : "text-gray-400"}`}
        >
          {rule.rule}
        </span>
        {rule.globs !== undefined && rule.globs !== "" ? (
          <div
            style={{
              fontSize: tinyFont,
            }}
            className="mt-1.5 flex flex-col gap-1"
          >
            <span className="italic">適用対象ファイル</span>
            <code
              className={`line-clamp-1 px-1 py-0.5 ${isDisabled ? "text-gray-500" : "text-gray-400"}`}
            >
              {rule.globs}
            </code>
          </div>
        ) : null}
      </div>
    </div>
  );
};

/**
 * Section that displays all available prompts with bookmarking functionality
 */
function PromptsSubSection() {
  const { selectedProfile } = useAuth();
  const { isCommandBookmarked, toggleBookmark } = useBookmarkedSlashCommands();
  const ideMessenger = use(IdeMessengerContext);

  const slashCommands = useAppSelector(
    (state) => state.config.config.slashCommands,
  );

  const editBlock = useEditBlock();

  const handleEdit = (prompt: PromptCommandWithSlug) => {
    editBlock(prompt.slug, prompt.sourceFile);
  };

  const handleAddPrompt = () => {
    void ideMessenger.request("config/addLocalWorkspaceBlock", {
      blockType: "prompts",
    });
  };

  const sortedCommands = useMemo(() => {
    const promptsWithSlug: PromptCommandWithSlug[] =
      structuredClone(slashCommands);
    // get the slugs from rawYaml
    if (
      selectedProfile?.rawYaml !== undefined &&
      selectedProfile.rawYaml !== ""
    ) {
      const parsed = parseConfigYaml(selectedProfile.rawYaml);
      const parsedPrompts = parsed.prompts ?? [];

      let index = 0;
      for (const commandWithSlug of promptsWithSlug) {
        // skip for local prompt files
        if (
          commandWithSlug.sourceFile !== undefined &&
          commandWithSlug.sourceFile !== ""
        ) {
          continue;
        }

        // 添字アクセスの型は undefined を含まないが、範囲外では undefined になる
        const yamlPrompt = parsedPrompts[index] as
          (typeof parsedPrompts)[number] | undefined;
        if (yamlPrompt !== undefined) {
          if ("uses" in yamlPrompt) {
            commandWithSlug.slug = yamlPrompt.uses;
          } else {
            commandWithSlug.slug = `${selectedProfile.fullSlug.ownerSlug}/${selectedProfile.fullSlug.packageSlug}`;
          }
        }
        index = index + 1;
      }
    }
    return promptsWithSlug.sort((a, b) => {
      const aBookmarked = isCommandBookmarked(a.name);
      const bBookmarked = isCommandBookmarked(b.name);
      if (aBookmarked && !bBookmarked) return -1;
      if (!aBookmarked && bBookmarked) return 1;
      return 0;
    });
  }, [slashCommands, isCommandBookmarked, selectedProfile]);

  return (
    <div>
      <ConfigHeader
        title="プロンプト"
        variant="sm"
        onAddClick={handleAddPrompt}
        addButtonTooltip="プロンプトを追加"
      />

      {sortedCommands.length > 0 ? (
        <Card>
          <div>
            {sortedCommands.map((prompt) => (
              <PromptRow
                key={prompt.name}
                prompt={prompt}
                isBookmarked={isCommandBookmarked(prompt.name)}
                setIsBookmarked={() => {
                  toggleBookmark(prompt);
                }}
                onEdit={() => {
                  handleEdit(prompt);
                }}
              />
            ))}
          </div>
        </Card>
      ) : (
        <Card>
          <EmptyState message="プロンプトが設定されていません。「+」ボタンをクリックするとプロンプトを追加できます。" />
        </Card>
      )}
    </div>
  );
}

/**
 * Helper function to add the appropriate default system message based on mode
 */
function addDefaultSystemMessage(
  rules: RuleWithSource[],
  mode: string,
  config: BrowserSerializedContinueConfig,
) {
  const modeConfig = {
    chat: {
      customMessage: config.selectedModelByRole.chat?.baseChatSystemMessage,
      defaultMessage: DEFAULT_CHAT_SYSTEM_MESSAGE,
      customSource: "model-options-chat" as RuleSource,
      defaultSource: "default-chat" as RuleSource,
    },
    agent: {
      customMessage: config.selectedModelByRole.chat?.baseAgentSystemMessage,
      defaultMessage: DEFAULT_AGENT_SYSTEM_MESSAGE,
      customSource: "model-options-agent" as RuleSource,
      defaultSource: "default-agent" as RuleSource,
    },
    plan: {
      customMessage: config.selectedModelByRole.chat?.basePlanSystemMessage,
      defaultMessage: DEFAULT_PLAN_SYSTEM_MESSAGE,
      customSource: "model-options-plan" as RuleSource,
      defaultSource: "default-plan" as RuleSource,
    },
  };

  // mode は文字列のため、未知の値では undefined になる（型は含まない）
  const currentMode = modeConfig[mode as keyof typeof modeConfig] as
    (typeof modeConfig)[keyof typeof modeConfig] | undefined;
  if (currentMode !== undefined) {
    const customMessage = currentMode.customMessage;
    const message =
      customMessage !== undefined && customMessage !== ""
        ? customMessage
        : currentMode.defaultMessage;
    const source =
      customMessage !== undefined && customMessage !== ""
        ? currentMode.customSource
        : currentMode.defaultSource;

    rules.unshift({
      rule: message,
      source,
    });
  }
}

// Define dropdown options for global rules
const globalRulesOptions = [
  { value: "workspace", label: "現在のワークスペース" },
  { value: "global", label: "グローバル" },
];

function RulesSubSection() {
  const { selectedProfile } = useAuth();
  const config = useAppSelector((store) => store.config.config);
  const mode = useAppSelector((store) => store.session.mode);
  const dispatch = useAppDispatch();
  const [globalRulesMode, setGlobalRulesMode] = useState<string>("workspace");
  const configLoading = useAppSelector((store) => store.config.loading);

  // 引数名 `mode` は会話モードの state `mode` を shadow するため、ruleScope と呼ぶ。
  const handleAddRule = (ruleScope?: string) => {
    const currentMode =
      ruleScope !== undefined && ruleScope !== "" ? ruleScope : globalRulesMode;
    dispatch(setShowDialog(true));
    dispatch(
      setDialogMessage(
        <AddRuleDialog
          mode={currentMode === "global" ? "global" : "workspace"}
        />,
      ),
    );
  };

  const handleOptionClick = (value: string) => {
    setGlobalRulesMode(value);
    handleAddRule(value);
  };

  const sortedRules: RuleWithSource[] = useMemo(() => {
    const rules = [...config.rules.map((rule) => ({ ...rule }))];

    // Use profile rawYaml to infer slugs
    if (
      selectedProfile?.rawYaml !== undefined &&
      selectedProfile.rawYaml !== ""
    ) {
      try {
        const parsed = parseConfigYaml(selectedProfile.rawYaml);
        const parsedRules = parsed.rules ?? [];
        let index = 0;
        for (const rule of rules) {
          if (rule.source === "rules-block") {
            let slug: string | undefined = undefined;
            const yamlRule = parsedRules[index] as
              (typeof parsedRules)[number] | undefined;
            if (yamlRule !== undefined) {
              if (typeof yamlRule !== "string" && "uses" in yamlRule) {
                slug = yamlRule.uses;
              } else {
                slug = `${selectedProfile.fullSlug.ownerSlug}/${selectedProfile.fullSlug.packageSlug}`;
              }
            }
            if (slug !== undefined && slug !== "") {
              rule.slug = slug;
            }

            index++;
          }
        }
      } catch (e) {
        console.error(
          "Rules notch section: failed to parse selected profile",
          e,
        );
      }
    }

    addDefaultSystemMessage(rules, mode, config);

    return rules;
  }, [config, selectedProfile, mode]);

  return (
    <div>
      <DropdownButton
        title="ルール"
        variant="sm"
        options={globalRulesOptions}
        onOptionClick={handleOptionClick}
        addButtonTooltip="ルールを追加"
      />

      <Card>
        {sortedRules.length > 0 ? (
          <div className="flex flex-col gap-3">
            {sortedRules.map((rule, index) => (
              // RuleWithSource に一意 id はない（name は省略可能で重複しうる）。
              // リストは並べ替え・再読み込みされるが項目に内部状態はないため
              // index キーが安全（意図的）。
              // eslint-disable-next-line @eslint-react/no-array-index-key -- RuleWithSource has no stable id
              <RuleCard key={index} rule={rule} />
            ))}
            {configLoading && (
              <div className="px-2 py-1.5 opacity-65">
                設定からルールを再読み込み中……
              </div>
            )}
          </div>
        ) : (
          <EmptyState message="ルールが設定されていません。「+」ボタンをクリックして最初のルールを追加してください。" />
        )}
      </Card>
    </div>
  );
}

export function RulesSection() {
  return (
    <>
      <ConfigHeader title="ルール" />

      <div className="space-y-6">
        <RulesSubSection />
        <PromptsSubSection />
      </div>
    </>
  );
}
