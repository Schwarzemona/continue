// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useEffect, useRef, useState } from "react";
import type { LLMInteraction } from "../../hooks/useLLMLog";
import useLLMSummary from "../../hooks/useLLMSummary";
import End from "./End";
import ResultGroup from "./ResultGroup";
import Start from "./Start";
import StatusIcon from "./StatusIcon";

export interface DetailsProps {
  interaction: LLMInteraction;
}

function renderCell(children: React.ReactNode) {
  return (
    <div className="border-0 border-r-2 border-solid border-(--vscode-panel-border) pr-2 pl-2">
      {children}
    </div>
  );
}

/**
 * A cell of statistics at the top of the details view
 */
function Cell({
  label,
  value,
  format,
}: {
  label: string;
  value: string | number | undefined;
  format?: (value: number) => string;
}) {
  return renderCell(
    value != undefined
      ? `${label}: ${format && typeof value === "number" ? format(value) : value}`
      : "",
  );
}

/**
 * A cell of statistics at the top of the details view with custom content
 */
function CustomCell({ children }: { children: React.ReactNode }) {
  return renderCell(children);
}

function formatSeconds(milliseconds: number) {
  return (milliseconds / 1000).toFixed(2) + "s";
}

export default function Details({ interaction }: DetailsProps) {
  const scrollTopRef = useRef<HTMLDivElement>(null);
  const lastResultRef = useRef<unknown>(null);
  const summary = useLLMSummary(interaction);
  const [isAtBottom, setIsAtBottom] = useState(true);

  // Handler to check if user is at the bottom
  function handleScroll() {
    const elt = scrollTopRef.current;
    if (!elt) {
      return;
    }
    // Allow a small threshold for floating point errors
    const threshold = 5;
    setIsAtBottom(
      elt.scrollHeight - elt.scrollTop - elt.clientHeight < threshold,
    );
  }

  useEffect(() => {
    if (interaction.end) {
      return;
    }

    const last = interaction.results[interaction.results.length - 1];
    if (last != lastResultRef.current) {
      lastResultRef.current = last;
      if (isAtBottom) {
        const lastChild = scrollTopRef.current?.lastChild;
        if (lastChild) {
          (lastChild as HTMLElement).scrollIntoView({
            behavior: "auto",
            block: "end",
          });
        }
      }
    }
  }, [interaction, isAtBottom]);

  return (
    <div className="m-0 flex min-w-0 flex-1 shrink grow flex-col">
      <div className="shrink-0">
        <div className="columns-3 gap-0 border-0 border-b-2 border-solid border-(--vscode-panel-border) p-0">
          <Cell label="タイプ" value={summary.type}></Cell>
          <CustomCell>
            結果: <StatusIcon interaction={interaction}></StatusIcon>
            {summary.result}
          </CustomCell>
        </div>
        <div className="columns-3 gap-0 border-0 border-b-2 border-solid border-(--vscode-panel-border) p-0">
          <Cell
            label="プロンプトトークン数"
            value={summary.promptTokens}
          ></Cell>
          <Cell label="生成トークン数" value={summary.generatedTokens}></Cell>
          <Cell label="推論トークン数" value={summary.thinkingTokens}></Cell>
        </div>
        <div className="columns-3 gap-0 border-0 border-b-2 border-solid border-(--vscode-panel-border) p-0">
          <Cell
            label="合計時間"
            value={summary.totalTime}
            format={formatSeconds}
          ></Cell>
          <Cell
            label="生成開始時間"
            value={summary.toFirstToken}
            format={formatSeconds}
          ></Cell>
          <Cell
            label="トークン/秒"
            value={summary.tokensPerSecond}
            format={(v: number) => v.toFixed(1)}
          ></Cell>
        </div>
        {/* {summary.costBreakdown && (
          <pre className="whitespace-pre-wrap px-2 ">
            {summary.costBreakdown.breakdown}
          </pre>
        )} */}
      </div>
      <div
        ref={scrollTopRef}
        className="grow overflow-auto"
        onScroll={handleScroll}
      >
        {interaction.start ? <Start item={interaction.start}></Start> : ""}
        <div className="p-2 whitespace-pre-wrap">
          {interaction.results.map((group, i) => {
            return (
              <ResultGroup
                // ログのグループに一意 id はなく、リストは追記専用（並べ替え・挿入なし）
                // のため index キーが安全（意図的）。
                // eslint-disable-next-line @eslint-react/no-array-index-key -- append-only log groups, no stable id
                key={i}
                group={group}
                prevGroupItem={interaction.results[i - 1]?.at(-1)}
              ></ResultGroup>
            );
          })}
        </div>
        {interaction.end ? <End item={interaction.end}></End> : ""}
      </div>
    </div>
  );
}
