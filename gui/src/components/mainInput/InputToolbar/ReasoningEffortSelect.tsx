// File name: ReasoningEffortSelect.tsx
// © 2026 Schwarzemona All rights reserved.
import { CheckIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import type { ReasoningEffort } from "core";
import { getSupportedReasoningEfforts } from "core/llm/reasoningEfforts";
import { useMemo } from "react";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import { selectSelectedChatModel } from "../../../redux/slices/configSlice";
import { setReasoningEffort } from "../../../redux/slices/sessionSlice";
import { setReasoningEffortSetting } from "../../../redux/slices/uiSlice";
import { ToolTip } from "../../gui/Tooltip";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "../../ui/Listbox";
import { useFontSize } from "../../ui/font";

/**
 * 推論強度の選択。対応する強度の一覧は provider 単位で決まるため、
 * 一覧が空の provider では描画しない。
 */
const DEFAULT_EFFORT: ReasoningEffort = "medium";

export function ReasoningEffortSelect() {
  const dispatch = useAppDispatch();
  const defaultModel = useAppSelector(selectSelectedChatModel);
  const effort = useAppSelector((store) => store.session.reasoningEffort);
  // モデル選択と同じ大きさの文字にする
  const tinyFont = useFontSize(-2);

  const supportedEfforts = useMemo(
    () => getSupportedReasoningEfforts(defaultModel),
    [defaultModel],
  );

  const selectedEffort =
    effort && supportedEfforts.includes(effort) ? effort : DEFAULT_EFFORT;

  if (!supportedEfforts.length) {
    return null;
  }

  const onSelect = (value: ReasoningEffort) => {
    dispatch(setReasoningEffort(value));
    if (defaultModel?.title !== undefined && defaultModel.title !== "") {
      dispatch(
        setReasoningEffortSetting({
          modelTitle: defaultModel.title,
          effort: value,
        }),
      );
    }
  };

  return (
    <Listbox value={selectedEffort} onChange={onSelect}>
      <ToolTip place="top" content="推論強度">
        <div className="relative">
          <ListboxButton
            data-testid="reasoning-effort-select"
            className="text-description h-4.5 gap-1 border-none"
          >
            <span
              className="hover:brightness-110"
              style={{ fontSize: tinyFont }}
            >
              {selectedEffort}
            </span>
            <ChevronDownIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
          </ListboxButton>
          <ListboxOptions className="min-w-0">
            {supportedEfforts.map((supportedEffort) => (
              <ListboxOption key={supportedEffort} value={supportedEffort}>
                <span style={{ fontSize: tinyFont }}>{supportedEffort}</span>
                <CheckIcon
                  className={`ml-auto h-3 w-3 ${
                    supportedEffort === selectedEffort ? "" : "opacity-0"
                  }`}
                />
              </ListboxOption>
            ))}
          </ListboxOptions>
        </div>
      </ToolTip>
    </Listbox>
  );
}
