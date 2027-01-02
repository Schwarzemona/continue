// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { DocumentTextIcon, GlobeAltIcon } from "@heroicons/react/24/outline";
import type { RuleMetadata } from "core";
import { getRuleSourceDisplayName } from "core/llm/rules/rules-utils";
import type { ComponentType } from "react";
import { useMemo } from "react";
import ToggleDiv from "../../ToggleDiv";
import { useOpenRule } from "../Lump/useEditBlock";

interface RulesPeekProps {
  appliedRules?: RuleMetadata[];
  icon?: ComponentType<React.SVGProps<SVGSVGElement>>;
}

interface RulesPeekItemProps {
  rule: RuleMetadata;
}

export function RulesPeekItem({ rule }: RulesPeekItemProps) {
  const isGlobal =
    rule.alwaysApply ?? (rule.globs === undefined || rule.globs === "");
  const openRule = useOpenRule();

  return (
    <div
      className="group mr-2 flex flex-col gap-0.5 overflow-hidden rounded px-1 py-0 hover:bg-white/10"
      data-testid="rules-peek-item"
      onClick={() => {
        openRule(rule);
      }}
    >
      <div className="flex items-center gap-1">
        {isGlobal ? (
          <GlobeAltIcon className="text-description-muted h-4 w-4 shrink-0" />
        ) : (
          <DocumentTextIcon className="text-description-muted h-4 w-4 shrink-0" />
        )}

        <div className="flex min-w-0 flex-1 gap-2">
          <div className="max-w-[50%] shrink-0 truncate font-medium">
            {rule.name !== undefined && rule.name !== ""
              ? rule.name
              : "エージェントルール"}
          </div>

          <div className="min-w-0 flex-1 truncate overflow-hidden whitespace-nowrap text-gray-500">
            {isGlobal
              ? "常に適用"
              : `パターン: ${typeof rule.globs === "string" ? rule.globs : Array.isArray(rule.globs) ? rule.globs.join(", ") : ""}`}
          </div>
        </div>
      </div>
      <div className="pl-5 text-gray-500">
        ソース: {getRuleSourceDisplayName(rule)}
      </div>
    </div>
  );
}

export function RulesPeek({
  appliedRules,
  icon = GlobeAltIcon,
}: RulesPeekProps) {
  const rules = useMemo(() => {
    return appliedRules ?? [];
  }, [appliedRules]);

  if (rules.length === 0) {
    return null;
  }

  return (
    <ToggleDiv
      icon={icon}
      title={`${rules.length}つのルールを適用中${rules.length > 1 ? "" : ""}`}
      testId="rules-peek"
    >
      {rules.map((rule, idx) => (
        <RulesPeekItem
          // RuleMetadata に一意 id はない（name は省略可能で重複しうる）。
          // リストは整体再計算のため index キーが安全（意図的）。
          // eslint-disable-next-line @eslint-react/no-array-index-key -- RuleMetadata has no stable id
          key={`rule-${idx}`}
          rule={rule}
        />
      ))}
    </ToggleDiv>
  );
}
