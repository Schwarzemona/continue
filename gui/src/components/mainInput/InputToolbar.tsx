// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  AtSymbolIcon,
  LightBulbIcon as LightBulbIconOutline,
  PhotoIcon,
} from "@heroicons/react/24/outline";
import { LightBulbIcon as LightBulbIconSolid } from "@heroicons/react/24/solid";
import type { InputModifiers } from "core";
import {
  modelSupportsImages,
  modelSupportsReasoning,
} from "core/llm/autodetect";
import { memo, use, useRef } from "react";
import { IdeMessengerContext } from "../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { selectUseActiveFile } from "../../redux/selectors";
import {
  selectSelectedChatModel,
  selectUIConfig,
} from "../../redux/slices/configSlice";
import { setHasReasoningEnabled } from "../../redux/slices/sessionSlice";
import { setReasoningSetting } from "../../redux/slices/uiSlice";
import { exitEdit } from "../../redux/thunks/edit";
import { getMetaKeyLabel } from "../../util";
import { ToolTip } from "../gui/Tooltip";
import ModelSelect from "../modelSelection/ModelSelect";
import { ModeSelect } from "../ModeSelect/ModeSelect";
import { Button } from "../ui/Button";
import { useFontSize } from "../ui/font";
import ContextStatus from "./ContextStatus";
import HoverItem from "./InputToolbar/HoverItem";
import { ReasoningEffortSelect } from "./InputToolbar/ReasoningEffortSelect";

export interface ToolbarOptions {
  hideUseCodebase?: boolean;
  hideImageUpload?: boolean;
  hideAddContext?: boolean;
  enterText?: string;
  hideSelectModel?: boolean;
}

interface InputToolbarProps {
  onEnter?: (modifiers: InputModifiers) => void;
  onAddContextItem?: () => void;
  onClick?: () => void;
  onImageFileSelected?: (file: File) => void;
  hidden?: boolean;
  toolbarOptions?: ToolbarOptions;
  disabled?: boolean;
  isMainInput?: boolean;
}

function InputToolbar(props: InputToolbarProps) {
  const dispatch = useAppDispatch();
  const ideMessenger = use(IdeMessengerContext);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const defaultModel = useAppSelector(selectSelectedChatModel);
  const useActiveFile = useAppSelector(selectUseActiveFile);
  // Enter で送信する設定（オフ時は Mod+Enter で送信）
  const enterToSend = useAppSelector(
    (state) => selectUIConfig(state)?.enterToSend ?? false,
  );
  const isInEdit = useAppSelector((store) => store.session.isInEdit);
  const codeToEdit = useAppSelector((store) => store.editModeState.codeToEdit);
  const hasReasoningEnabled = useAppSelector(
    (store) => store.session.hasReasoningEnabled,
  );
  const isEnterDisabled =
    props.disabled === true || (isInEdit && codeToEdit.length === 0);

  const supportsImages =
    defaultModel !== null &&
    modelSupportsImages(
      defaultModel.provider,
      defaultModel.model,
      defaultModel.title,
      defaultModel.capabilities,
    );

  const supportsReasoning = modelSupportsReasoning(defaultModel);

  const smallFont = useFontSize(-2);
  const tinyFont = useFontSize(-2);

  return (
    <>
      <div
        onClick={props.onClick}
        className={`find-widget-skip bg-vsc-input-background @container flex flex-row items-center justify-between gap-1 pt-1 select-none ${props.hidden === true ? "pointer-events-none h-0 cursor-default opacity-0" : "pointer-events-auto mt-2 cursor-text opacity-100"}`}
        style={{
          fontSize: smallFont,
        }}
      >
        <div className="flex min-w-0 flex-1 flex-row items-center gap-1">
          {!isInEdit && (
            <ToolTip place="top" content="モードを選択">
              <HoverItem className="p-0!">
                <ModeSelect />
              </HoverItem>
            </ToolTip>
          )}
          <ToolTip place="top" content="モデルを選択">
            <HoverItem className="min-w-0 p-0!">
              <ModelSelect />
            </HoverItem>
          </ToolTip>
          <div className="text-description -mb-1 flex shrink-0 items-center transition-colors duration-200 @max-[460px]:hidden">
            {props.toolbarOptions?.hideImageUpload !== true &&
              supportsImages && (
                <>
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: "none" }}
                    accept=".jpg,.jpeg,.png,.gif,.svg,.webp"
                    onChange={(e) => {
                      const files = e.target.files ?? [];
                      for (const file of files) {
                        props.onImageFileSelected?.(file);
                      }
                      if (fileInputRef.current) {
                        fileInputRef.current.value = "";
                      }
                    }}
                  />

                  <ToolTip place="top" content="画像を添付">
                    <HoverItem className="">
                      <PhotoIcon
                        className="text-success h-4 w-4 hover:brightness-125"
                        onClick={() => {
                          fileInputRef.current?.click();
                        }}
                      />
                    </HoverItem>
                  </ToolTip>
                </>
              )}
            {props.toolbarOptions?.hideAddContext !== true && (
              <ToolTip place="top" content="コンテキストを添付">
                <HoverItem onClick={props.onAddContextItem}>
                  <AtSymbolIcon className="text-info h-4 w-4 hover:brightness-125" />
                </HoverItem>
              </ToolTip>
            )}
            {supportsReasoning && (
              <HoverItem
                onClick={() => {
                  dispatch(
                    setHasReasoningEnabled(hasReasoningEnabled !== true),
                  );
                  if (
                    defaultModel?.title !== undefined &&
                    defaultModel.title !== ""
                  ) {
                    dispatch(
                      setReasoningSetting({
                        modelTitle: defaultModel.title,
                        enabled: hasReasoningEnabled !== true,
                      }),
                    );
                  }
                }}
              >
                <ToolTip
                  place="top"
                  content={
                    hasReasoningEnabled === true ? "推論が有効" : "推論が無効"
                  }
                >
                  {hasReasoningEnabled === true ? (
                    <LightBulbIconOutline className="text-warning h-4 w-4" />
                  ) : (
                    <LightBulbIconSolid className="h-4 w-4 hover:brightness-150" />
                  )}
                </ToolTip>
              </HoverItem>
            )}
            {hasReasoningEnabled === true && <ReasoningEffortSelect />}
          </div>
        </div>

        <div
          className="text-description flex shrink-0 items-center gap-2 whitespace-nowrap"
          style={{
            fontSize: tinyFont,
          }}
        >
          {!isInEdit && <ContextStatus />}
          {!isInEdit && (
            <div className="flex @max-[560px]:hidden">
              <ToolTip place="top-end" content="改行">
                <span data-testid="input-newline-hint">
                  {enterToSend ? <i>⇧ + ⏎</i> : <i>⏎</i>} 改行
                </span>
              </ToolTip>
            </div>
          )}
          {isInEdit && (
            <HoverItem
              className="hidden hover:underline sm:flex"
              onClick={() => {
                void dispatch(exitEdit({}));
                ideMessenger.post("focusEditor", undefined);
              }}
            >
              <span>
                <i>Esc</i>で編集を終了
              </span>
            </HoverItem>
          )}
          <ToolTip
            place="top"
            content={`送信(${enterToSend ? "⏎" : `${getMetaKeyLabel()} + ⏎`})`}
          >
            <Button
              variant={props.isMainInput === true ? "primary" : "secondary"}
              data-testid="submit-input-button"
              onClick={() => {
                if (props.onEnter) {
                  // Mod + Enter と同じく、アクティブファイルの設定どおりに送信する
                  props.onEnter({
                    useCodebase: false,
                    noContext: useActiveFile !== true,
                  });
                }
              }}
              disabled={isEnterDisabled}
            >
              <span className="@max-[460px]:hidden">
                {enterToSend ? "⏎" : `${getMetaKeyLabel()} + ⏎`}{" "}
                {props.toolbarOptions?.enterText ?? "送信"}
              </span>
              <span className="hidden @max-[460px]:inline">
                {props.toolbarOptions?.enterText ?? "送信"}
              </span>
            </Button>
          </ToolTip>
        </div>
      </div>
    </>
  );
}

function shallowToolbarOptionsEqual(a?: ToolbarOptions, b?: ToolbarOptions) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.hideAddContext === b.hideAddContext &&
    a.hideImageUpload === b.hideImageUpload &&
    a.hideUseCodebase === b.hideUseCodebase &&
    a.hideSelectModel === b.hideSelectModel &&
    a.enterText === b.enterText
  );
}

export default memo(
  InputToolbar,
  (prev, next) =>
    prev.hidden === next.hidden &&
    prev.disabled === next.disabled &&
    prev.isMainInput === next.isMainInput &&
    shallowToolbarOptionsEqual(prev.toolbarOptions, next.toolbarOptions),
);
