// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { useContext } from "react";
import { IdeMessengerContext } from "../../../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../../../redux/hooks";
import { exitEdit } from "../../../../redux/thunks/edit";
import AcceptRejectDiffButtons from "../../../AcceptRejectDiffButtons";
import { useMainEditor } from "../../TipTapEditor/MainEditorProvider";

export function EditOutcomeToolbar() {
  const dispatch = useAppDispatch();
  const editApplyState = useAppSelector(
    (store) => store.editModeState.applyState,
  );
  const { mainEditor } = useMainEditor();
  const ideMessenger = useContext(IdeMessengerContext);

  return (
    <div className="text-description-muted flex items-center justify-between py-0.5">
      <div className="bg-badge rounded px-1.5">
        <span>差分 {editApplyState.numDiffs} 件</span>
      </div>
      <AcceptRejectDiffButtons
        applyStates={[editApplyState]}
        onAcceptOrReject={async (outcome) => {
          if (outcome === "acceptDiff") {
            await dispatch(exitEdit({}));
            ideMessenger.post("focusEditor", undefined);
          } else {
            mainEditor?.commands.focus();
          }
        }}
      />
    </div>
  );
}
