// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ToolPolicy } from "@continuedev/terminal-security";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";
import type { Tool } from "core";
import { BUILT_IN_GROUP_NAME } from "core/tools/builtIn";
import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { Tooltip } from "react-tooltip";
import { ToolTip } from "../../../components/gui/Tooltip";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "../../../components/ui/Listbox";
import { useFontSize } from "../../../components/ui/font";
import { useAppSelector } from "../../../redux/hooks";
import { addTool, setToolPolicy } from "../../../redux/slices/uiSlice";

interface ToolPolicyItemProps {
  tool: Tool;
  duplicatesDetected: boolean;
  isGroupEnabled: boolean;
}

export function ToolPolicyItem(props: ToolPolicyItemProps) {
  const dispatch = useDispatch();
  // Record の添字アクセスは未登録時に undefined を返す（型は含まない）
  const policy = useAppSelector(
    (state): ToolPolicy | undefined =>
      state.ui.toolSettings[props.tool.function.name],
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const mode = useAppSelector((state) => state.session.mode);

  useEffect(() => {
    if (!policy) {
      dispatch(addTool(props.tool));
    }
    // dispatch は参照安定。props.tool は addTool が読み取るため追跡する
  }, [props.tool.function.name, policy, props.tool, dispatch]);

  const parameters = useMemo(() => {
    // parameters は Record<string, any> の JSON Schema。properties の形を検証してから使う
    const rawProperties: unknown = props.tool.function.parameters?.properties;
    if (typeof rawProperties !== "object" || rawProperties === null) {
      return undefined;
    }
    return Object.entries(rawProperties).map(
      ([name, schema]): [string, { description?: string; type?: string }] => {
        const record =
          typeof schema === "object" && schema !== null
            ? (schema as Record<string, unknown>)
            : {};
        return [
          name,
          {
            description:
              typeof record.description === "string"
                ? record.description
                : undefined,
            // JSON Schema では type が配列（["string", "null"] 等）の場合がある
            type:
              typeof record.type === "string"
                ? record.type
                : Array.isArray(record.type)
                  ? record.type
                      .filter((t): t is string => typeof t === "string")
                      .join(",")
                  : undefined,
          },
        ];
      },
    );
  }, [props.tool.function.parameters]);

  const fontSize = useFontSize(-2);

  const disabled =
    !props.isGroupEnabled ||
    (mode === "plan" &&
      props.tool.group === BUILT_IN_GROUP_NAME &&
      !props.tool.readonly);

  if (!policy) {
    return null;
  }
  const disabledTooltipId = `disabled-note-${props.tool.group}-${props.tool.displayTitle}-${props.tool.function.name}`;

  return (
    <div
      className="flex flex-col"
      style={{
        fontSize,
      }}
    >
      <div className="hover:bg-opacity-5 flex flex-col rounded px-2 py-2 hover:bg-gray-50">
        <div className="flex flex-row items-start justify-between">
          <div
            className="flex flex-1 cursor-pointer flex-row items-start gap-1.5"
            onClick={() => {
              setIsExpanded((val) => !val);
            }}
          >
            <ChevronRightIcon
              className={`xs:flex hidden h-3 w-3 shrink-0 pt-1 transition-all duration-200 ${isExpanded ? "rotate-90" : ""}`}
            />

            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1">
                {props.duplicatesDetected ? (
                  <ToolTip
                    place="bottom"
                    className="flex flex-wrap items-center"
                    content={
                      <p className="m-0 p-0">
                        <span>ツール名が重複</span>{" "}
                        <code>{props.tool.function.name}</code>{" "}
                        <span>
                          重複しているツール名を検出しました。
                          権限が競合し、動作が予測不能になる可能性があります。
                        </span>
                      </p>
                    }
                  >
                    <InformationCircleIcon className="h-3 w-3 shrink-0 cursor-help text-yellow-500" />
                  </ToolTip>
                ) : null}
                {props.tool.faviconUrl !== undefined &&
                  props.tool.faviconUrl !== "" && (
                    <img
                      src={props.tool.faviconUrl}
                      alt={props.tool.displayTitle}
                      className="h-3 w-3 shrink-0"
                    />
                  )}
                <span className="line-clamp-1 break-all">
                  {props.tool.originalFunctionName ?? props.tool.function.name}
                </span>
              </div>
              <div className="text-description line-clamp-3">
                {props.tool.function.description}
              </div>
            </div>
          </div>

          <div className="flex w-20 justify-end sm:w-24">
            <Listbox
              value={disabled || policy === "disabled" ? "disabled" : policy}
              onChange={(newPolicy) => {
                if (!disabled && newPolicy !== policy) {
                  dispatch(
                    setToolPolicy({
                      toolName: props.tool.function.name,
                      policy: newPolicy as ToolPolicy,
                    }),
                  );
                }
              }}
              disabled={disabled}
            >
              <div className="relative">
                <ListboxButton
                  className={`border-command-border h-7 w-full justify-between px-3 ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
                  data-testid={`tool-policy-item-${props.tool.function.name}`}
                  data-tooltip-id={disabled ? disabledTooltipId : undefined}
                >
                  <span className="">
                    {disabled || policy === "disabled"
                      ? "使用不可"
                      : policy === "allowedWithoutPermission"
                        ? "自動承認"
                        : "手動承認"}
                  </span>
                  <ChevronDownIcon className="h-3 w-3" />
                </ListboxButton>
                {!disabled && (
                  <ListboxOptions className="min-w-0">
                    <ListboxOption value="allowedWithoutPermission">
                      自動承認
                    </ListboxOption>
                    <ListboxOption value="allowedWithPermission">
                      手動承認
                    </ListboxOption>
                    <ListboxOption value="disabled">使用不可</ListboxOption>
                  </ListboxOptions>
                )}
              </div>
            </Listbox>
          </div>
        </div>
        <Tooltip id={disabledTooltipId}>
          {mode === "chat"
            ? "会話モードではツールが無効です"
            : !props.isGroupEnabled
              ? "グループがオフになっています"
              : "計画モードではツールが無効です"}
        </Tooltip>
      </div>
      <div
        className={`flex flex-col overflow-hidden ${isExpanded ? "h-min" : "h-0 opacity-0"} gap-x-1 gap-y-2 pl-2 transition-all`}
      >
        <span className="mt-1.5 font-bold">説明:</span>
        <span className="italic">{props.tool.function.description}</span>
        {parameters ? (
          <>
            <span className="font-bold">引数:</span>
            {parameters.map((param) => (
              <div key={param[0]} className="block">
                <code className="">{param[0]}</code>
                <span className="ml-1">{`(${param[1].type ?? "unknown"}):`}</span>
                <span className="ml-1 italic">
                  {param[1].description ?? "説明なし"}
                </span>
              </div>
            ))}
          </>
        ) : null}
        <div className="h-1"></div>
      </div>
    </div>
  );
}
