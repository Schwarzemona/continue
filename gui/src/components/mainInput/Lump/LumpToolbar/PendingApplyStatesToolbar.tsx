// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ApplyState } from "core";
import { getUriPathBasename } from "core/util/uri";
import AcceptRejectDiffButtons from "../../../AcceptRejectDiffButtons";
import FileIcon from "../../../FileIcon";

interface PendingApplyStatesToolbarProps {
  pendingApplyStates: ApplyState[];
}

export function PendingApplyStatesToolbar({
  pendingApplyStates,
}: PendingApplyStatesToolbarProps) {
  // Group apply states by filepath
  const applyStatesByFilepath = pendingApplyStates.reduce<
    Record<string, ApplyState[]>
  >((acc, state) => {
    const filepath = state.filepath || ""; // Use empty string as fallback
    if (!acc[filepath]) {
      acc[filepath] = [];
    }
    acc[filepath].push(state);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-2">
      {Object.entries(applyStatesByFilepath).map(([filepath, states]) => (
        <div key={filepath} className="flex justify-between gap-3">
          {filepath && (
            <span className="bg-badge flex max-w-[75%] min-w-0 items-center gap-1 truncate rounded pr-1">
              <FileIcon filename={filepath} height="18px" width="18px" />
              <span className="truncate">{getUriPathBasename(filepath)}</span>
            </span>
          )}
          <AcceptRejectDiffButtons
            applyStates={states}
            onAcceptOrReject={() => {
              // no-op: 表示専用のツールバーでは承認/拒否を処理しない
            }}
          />
        </div>
      ))}
    </div>
  );
}
