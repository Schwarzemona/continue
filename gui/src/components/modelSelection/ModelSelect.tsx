// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ArrowPathIcon,
  ChevronDownIcon,
  Cog6ToothIcon,
  CubeIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useMemo, useRef } from "react";
import { useAuth } from "../../context/Auth";
import { AddModelForm } from "../../forms/AddModelForm";
import { useConfigNavigation } from "../../hooks/useConfigNavigation";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { setDialogMessage, setShowDialog } from "../../redux/slices/uiSlice";
import { updateSelectedModelByRole } from "../../redux/thunks/updateSelectedModelByRole";
import { getMetaKeyLabel, isMetaEquivalentKeyPressed } from "../../util";
import { Button } from "../ui/Button";
import { Divider } from "../ui/Divider";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "../ui/Listbox";
import { useFontSize } from "../ui/font";

interface ModelOptionProps {
  option: Option;
  idx: number;
  showMissingApiKeyMsg: boolean;
  isSelected?: boolean;
}

interface Option {
  value: string;
  title: string;
  apiKey?: string;
  sourceFile?: string;
  isAutoDetected?: boolean;
}

function modelSelectTitle(
  model: { title?: string; model?: string; class_name?: string } | null,
): string {
  if (model?.title !== undefined && model.title !== "") return model.title;
  if (model?.model !== undefined && model.model.trim() !== "") {
    if (model.class_name !== undefined && model.class_name !== "") {
      return `${model.class_name} - ${model.model}`;
    }
    return model.model;
  }
  return model?.class_name ?? "";
}

/**makeshift way to close the headlessui listbox due to absence of open state on the listbox */
function closeDropDown(button: HTMLButtonElement | null) {
  if (!button) return;
  button.classList.add("hidden");
  setTimeout(() => {
    button.classList.remove("hidden");
  });
}

function ModelOption({
  option,
  idx,
  showMissingApiKeyMsg,
  isSelected,
}: ModelOptionProps) {
  const { toggleConfig } = useConfigNavigation();

  function handleOptionClick(e: React.MouseEvent) {
    if (showMissingApiKeyMsg) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function handleConfigureClick(e: React.MouseEvent) {
    e.stopPropagation();
    toggleConfig("models");
  }
  const tinyFont = useFontSize(-2);

  return (
    <ListboxOption
      key={idx}
      disabled={showMissingApiKeyMsg}
      value={option.value}
      onClick={handleOptionClick}
      className={`group ${isSelected === true ? "bg-list-active text-list-active-foreground" : ""}`}
    >
      <div className="flex w-full items-center justify-between gap-5">
        <div className="flex items-center gap-2 py-0.5">
          <CubeIcon className="h-3 w-3 shrink-0" />
          <span className="line-clamp-1" style={{ fontSize: tinyFont }}>
            {option.title}
            {option.isAutoDetected === true && (
              <span className="text-description-muted ml-1.5 text-[10px] italic">
                (自動検出)
              </span>
            )}
            {showMissingApiKeyMsg && (
              <span className="ml-1.5 text-[10px] italic">
                (APIキーがありません)
              </span>
            )}
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="text-description-muted hover:enabled:text-foreground my-0 h-4 w-4 p-0 opacity-0 transition-opacity group-hover:opacity-100"
          onClick={handleConfigureClick}
        >
          <Cog6ToothIcon className="h-3.5 w-3.5" />
        </Button>
      </div>
    </ListboxOption>
  );
}

function ModelSelect() {
  const dispatch = useAppDispatch();
  const { toggleConfig } = useConfigNavigation();

  const isInEdit = useAppSelector((store) => store.session.isInEdit);
  const config = useAppSelector((state) => state.config.config);
  const isConfigLoading = useAppSelector((state) => state.config.loading);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { selectedProfile } = useAuth();
  const tinyFont = useFontSize(-2);

  let selectedModel = null;
  let allModels = null;
  if (isInEdit) {
    allModels = config.modelsByRole.edit;
    selectedModel = config.selectedModelByRole.edit;
  }
  selectedModel ??= config.selectedModelByRole.chat;
  if (!allModels || allModels.length === 0) {
    allModels = config.modelsByRole.chat;
  }

  // options / sortedOptions は allModels からの派生値: effect で setState せず useMemo で計算する
  const options = useMemo(
    () =>
      allModels.map((model) => {
        return {
          value: model.title,
          title: modelSelectTitle(model),
          apiKey: model.apiKey,
          sourceFile: model.sourceFile,
          isAutoDetected: model.isFromAutoDetect,
        };
      }),
    [allModels],
  );

  // Sort so that options without an API key are at the end
  const sortedOptions = useMemo(() => {
    const alphaSort = [...options].sort((a, b) =>
      a.title.localeCompare(b.title),
    );
    const enabledOptions = alphaSort.filter((option) => option.apiKey !== "");
    const disabledOptions = alphaSort.filter((option) => option.apiKey === "");

    return [...enabledOptions, ...disabledOptions];
  }, [options]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "'" &&
        isMetaEquivalentKeyPressed(event) &&
        !event.shiftKey // To prevent collisions w/ assistant toggle logic
      ) {
        if (!selectedProfile) {
          return;
        }

        const currentIndex = options.findIndex(
          (option) => option.value === selectedModel?.title,
        );
        let nextIndex = (currentIndex + 1) % options.length;
        if (nextIndex < 0) nextIndex = options.length - 1;
        const newModelTitle = options[nextIndex].value;

        void dispatch(
          updateSelectedModelByRole({
            selectedProfile,
            role: "chat",
            modelTitle: newModelTitle,
          }),
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
    // dispatch は参照安定。selectedProfile はハンドラが読み取るため追跡する
  }, [options, selectedModel, dispatch, selectedProfile]);

  function onClickAddModel(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();

    closeDropDown(buttonRef.current);

    dispatch(setShowDialog(true));
    dispatch(
      setDialogMessage(
        <AddModelForm
          onDone={() => {
            dispatch(setShowDialog(false));
          }}
        />,
      ),
    );
  }

  function onClickConfigureModels(e: React.MouseEvent) {
    e.stopPropagation();
    e.preventDefault();

    closeDropDown(buttonRef.current);

    toggleConfig("models");
  }

  const hasNoModels = allModels.length === 0;

  return (
    <Listbox
      onChange={(val: string) => {
        if (val === selectedModel?.title) return;
        void dispatch(
          updateSelectedModelByRole({
            selectedProfile,
            role: isInEdit ? "edit" : "chat",
            modelTitle: val,
          }),
        );
      }}
    >
      <div className="relative flex min-w-0">
        <ListboxButton
          data-testid="model-select-button"
          ref={buttonRef}
          className="text-description h-[18px] min-w-0 gap-1 border-none"
        >
          <span
            className="min-w-[3rem] truncate whitespace-nowrap hover:brightness-110"
            style={{ fontSize: tinyFont }}
            title={modelSelectTitle(selectedModel) || "モデルを選択"}
          >
            {modelSelectTitle(selectedModel) || "モデルを選択"}
          </span>
          <ChevronDownIcon
            className="hidden h-3 w-3 shrink-0 hover:brightness-110 min-[200px]:flex"
            aria-hidden="true"
          />
        </ListboxButton>
        <ListboxOptions className="min-w-[160px]">
          <div className="flex items-center justify-between px-1.5 py-1">
            <span
              className="text-description font-medium"
              style={{ fontSize: tinyFont }}
            >
              モデル
            </span>
            <div className="flex items-center gap-0.5">
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  onClickConfigureModels(e);
                }}
                variant="ghost"
                size="sm"
                className="my-0 h-5 w-5 p-0"
              >
                <Cog6ToothIcon className="text-description h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div
            className="no-scrollbar max-h-[300px] overflow-y-auto"
            style={{ fontSize: tinyFont }}
          >
            {isConfigLoading ? (
              <div className="text-description flex items-center gap-2 px-2 pt-1 pb-2">
                <ArrowPathIcon className="animate-spin-slow h-3 w-3" />
                <span>設定を読み込み中</span>
              </div>
            ) : hasNoModels ? (
              <div className="text-description-muted px-2 py-4 text-center">
                モデルの設定がありません
              </div>
            ) : (
              sortedOptions.map((option, idx) => (
                <ModelOption
                  option={option}
                  idx={idx}
                  key={option.value}
                  showMissingApiKeyMsg={option.apiKey === ""}
                  isSelected={option.value === selectedModel?.title}
                />
              ))
            )}
          </div>

          {!isConfigLoading && (
            <>
              <Divider className="mb-0!" />
              <ListboxOption
                key={options.length}
                onClick={onClickAddModel}
                value={"addModel"}
                className="px-2 py-2"
              >
                <span
                  className="text-description flex flex-row items-center"
                  style={{ fontSize: tinyFont }}
                >
                  <PlusIcon className="mr-1.5 h-3.5 w-3.5" />
                  追加の会話モデル
                </span>
              </ListboxOption>

              <Divider className="my-0!" />
              <div
                className="text-description flex items-center justify-start p-2"
                style={{ fontSize: tinyFont }}
              >
                <span className="block">
                  <code>{getMetaKeyLabel()} + '</code>でモデルを切り替え
                </span>
              </div>
            </>
          )}
        </ListboxOptions>
      </div>
    </Listbox>
  );
}

export default ModelSelect;
