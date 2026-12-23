// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { memo } from "react";
import type { LLMResult } from "../../hooks/useLLMLog";
import Result from "./Result";

interface ResultGroupProps {
  group: LLMResult[];
  // 前のグループの最後の結果。グループ境界をまたぐ連続でもロールラベルの
  // 抑制が途切れないようにするために渡す。
  prevGroupItem?: LLMResult;
}

// 外側の const 束縛を shadow しないため、Inner と命名する。
const ResultGroup = memo(function ResultGroupInner({
  group,
  prevGroupItem,
}: ResultGroupProps) {
  return (
    <>
      {group.map((result, i) => (
        <Result
          key={`${result.timestamp}-${i}`}
          result={result}
          prevResult={i === 0 ? prevGroupItem : group[i - 1]}
        ></Result>
      ))}
    </>
  );
});

export default ResultGroup;
