// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import {
  ArrowRightIcon,
  AtSymbolIcon,
  ChatBubbleLeftIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import type { Editor } from "@tiptap/react";
import type { RangeInFile } from "core";
import {
  type Ref,
  use,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDispatch } from "react-redux";
import styled from "styled-components";
import {
  defaultBorderRadius,
  lightGray,
  vscForeground,
  vscListActiveBackground,
  vscListActiveForeground,
  vscQuickInputBackground,
} from "../..";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppSelector } from "../../../redux/hooks";
import { setDialogMessage, setShowDialog } from "../../../redux/slices/uiSlice";
import { fontSize } from "../../../util";
import FileIcon from "../../FileIcon";
import SafeImg from "../../SafeImg";
import AddDocsDialog from "../../dialogs/AddDocsDialog";
import HeaderButtonWithToolTip from "../../gui/HeaderButtonWithToolTip";
import { Button } from "../../ui/Button";
import { NAMED_ICONS } from "../icons";
import type { ComboBoxItem, ComboBoxItemType } from "../types";

export function getIconFromDropdownItem(
  id: string | undefined,
  type: ComboBoxItemType,
) {
  const typeIcon =
    type === "contextProvider" ? AtSymbolIcon : ChatBubbleLeftIcon;
  return id !== undefined && id !== ""
    ? (NAMED_ICONS[id] ?? typeIcon)
    : typeIcon;
}

/**
 * props で受け取ったアイコンコンポーネントを描画する。
 * 動的解決したコンポーネントを render 内のローカル変数に束縛して JSX に使うと
 * `react/static-components` に検出されるため、props 経由（パラメータは静的扱い）
 * で解決したコンポーネントの identity が安定していることを明示する。
 */
export function ResolvedItemIcon({
  icon: Icon,
  className,
  height = "1.2em",
  width = "1.2em",
}: {
  icon: React.ElementType;
  className?: string;
  height?: string | number;
  width?: string | number;
}) {
  return <Icon className={className} height={height} width={width} />;
}

function DropdownIcon(props: { className?: string; item: ComboBoxItem }) {
  if (props.item.type === "action") {
    return <PlusIcon className={`${props.className} h-3 w-3`} />;
  }

  const provider =
    props.item.type === "contextProvider" || props.item.type === "slashCommand"
      ? props.item.id
      : props.item.type;

  const fallbackIcon = (
    <ResolvedItemIcon
      icon={getIconFromDropdownItem(provider, props.item.type)}
      className={`${props.className} shrink-0`}
    />
  );

  if (props.item.icon === undefined || props.item.icon === "") {
    return fallbackIcon;
  }

  return (
    <SafeImg
      className="shrink-0 pr-2"
      src={props.item.icon}
      height="18em"
      width="18em"
      fallback={fallbackIcon}
    />
  );
}

const ItemsDiv = styled.div`
  border-radius: ${defaultBorderRadius};
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.05),
    0px 10px 20px rgba(0, 0, 0, 0.1);
  font-size: ${fontSize(0)};
  overflow-x: hidden;
  overflow-y: auto;
  max-height: 330px;
  padding: 0.2rem;
  position: relative; // absolute to test tippy.js bug

  background-color: ${vscQuickInputBackground};
  /* backdrop-filter: blur(12px); */
`;

const ItemDiv = styled.div`
  background: transparent;
  border: 1px solid transparent;
  border-radius: 0.4rem;
  display: block;
  margin: 0;
  padding: 2px 4px;
  text-align: left;
  width: 100%;
  color: ${vscForeground};
  font-size: ${fontSize(0)};

  &.is-selected {
    background-color: ${vscListActiveBackground};
    color: ${vscListActiveForeground};
  }
`;

const QueryInput = styled.textarea`
  background-color: #fff1;
  border: 1px solid ${lightGray};
  border-radius: ${defaultBorderRadius};
  overflow: hidden;

  padding: 0.2rem 0.4rem;
  width: 240px;

  color: ${vscForeground};

  &:focus {
    outline: none;
  }

  font-family: inherit;
  resize: none;
`;

/** TipTap の suggestion 側 (ReactRenderer.ref) から呼ばれる imperative handle */
export interface AtMentionDropdownHandle {
  onKeyDown: ({ event }: { event: KeyboardEvent }) => boolean;
}

export interface AtMentionDropdownProps {
  items: ComboBoxItem[];
  command: (item: ComboBoxItem & { itemType?: ComboBoxItemType }) => void;

  editor: Editor;
  enterSubmenu?: (editor: Editor, providerId: string) => void;
  onClose: () => void;
  /** React 19 では forwardRef 不要、ref は props として受け取る */
  ref?: Ref<AtMentionDropdownHandle>;
}

const formatFileSize = (fileSize: number) => {
  const KB = 1000;
  const MB = 1000_000;
  const GB = 1000_000_000;

  if (fileSize > GB) {
    return `${(fileSize / GB).toFixed(1)} GB`;
  } else if (fileSize > MB) {
    return `${(fileSize / MB).toFixed(1)} MB`;
  } else if (fileSize > KB) {
    return `${(fileSize / KB).toFixed(1)} KB`;
  }

  return `${fileSize} byte${fileSize > 1 ? "s" : ""}`;
};

const AtMentionDropdown = (props: AtMentionDropdownProps) => {
  const dispatch = useDispatch();

  const ideMessenger = use(IdeMessengerContext);
  const isInAgentMode = useAppSelector(
    (store) => store.session.mode === "agent",
  );

  const [selectedIndex, setSelectedIndex] = useState(0);

  const [subMenuTitle, setSubMenuTitle] = useState<string | undefined>(
    undefined,
  );
  const [querySubmenuItem, setQuerySubmenuItem] = useState<
    ComboBoxItem | undefined
  >(undefined);

  async function isItemTooBig(
    name: string,
    query: string,
  ): Promise<[boolean, number]> {
    const selectedCode: RangeInFile[] = [];
    // Get context item from core
    const contextResult = await ideMessenger.request(
      "context/getContextItems",
      {
        name,
        query,
        fullInput: "",
        selectedCode,
        isInAgentMode,
      },
    );

    if (contextResult.status === "error") {
      return [false, -1];
    }

    const item = contextResult.content[0];

    // Check if the context item exceeds the context length of the selected model
    const result = await ideMessenger.request("isItemTooBig", {
      item,
    });

    if (result.status === "error") {
      return [false, -1];
    }

    const size = new Blob([item.content]).size;

    return [result.content, size];
  }

  function handleItemTooBig(
    fileExceeds: boolean,
    fileSize: number,
    item: ComboBoxItem,
  ) {
    if (fileExceeds) {
      props.editor
        .chain()
        .focus()
        .command(({ tr, state }) => {
          const text = state.doc.textBetween(
            0,
            state.selection.from,
            "\n",
            "\n",
          ); // Get the text before the cursor
          const lastAtIndex = text.lastIndexOf("@");

          if (lastAtIndex !== -1) {
            // Delete text after the last "@"
            tr.delete(lastAtIndex + 1, state.selection.from);
            return true;
          }
          return false;
        })
        .run();

      // Trigger warning message
      void ideMessenger.ide.showToast(
        "warning",
        fileSize > 0
          ? "ファイルがモデルのコンテキスト長を超えています"
          : "ファイルの読み込み中にエラーが発生しました",
        {
          modal: true,
          detail:
            fileSize > 0
              ? `'${item.title}'はモデルの許容コンテキスト長を超えているため追加できません。ファイルサイズ: ${formatFileSize(fileSize)}`
              : `'${item.title}'を読み込めませんでした。ファイルが存在し、正しい権限があるか確認してください。`,
        },
      );
    } else {
      props.command({ ...item, itemType: item.type });
    }
  }

  // effect の deps を識別子で追跡可能にするため、effect が読む props を
  // effect の外で destructuring する（rule の推奨する是正）
  const { items: propItems, editor: propEditor, onClose: propOnClose } = props;

  // propItems / subMenuTitle からの派生値は effect で setState せず useMemo で計算する
  const { allItems, loadingSubmenuItem } = useMemo(() => {
    const items = [...propItems];
    if (subMenuTitle === "入力して検索") {
      items.push({
        title: "ドキュメントを追加",
        type: "action",
        action: () => {
          dispatch(setShowDialog(true));
          dispatch(setDialogMessage(<AddDocsDialog />));

          // Delete back to last '@'
          const { tr } = propEditor.view.state;
          const text = tr.doc.textBetween(0, tr.selection.from);
          const start = text.lastIndexOf("@");
          propEditor.view.dispatch(
            tr.delete(start, tr.selection.from).scrollIntoView(),
          );
        },
        description: "",
      });
    } else if (subMenuTitle === ".prompt files") {
      items.push({
        title: "新しい.promptファイル",
        type: "action",
        action: () => {
          ideMessenger.post("config/newPromptFile", undefined);
          const { tr } = propEditor.view.state;
          const text = tr.doc.textBetween(0, tr.selection.from);
          const start = text.lastIndexOf("@");
          if (start !== -1) {
            propEditor.view.dispatch(
              tr.delete(start, tr.selection.from).scrollIntoView(),
            );
          }
          propOnClose(); // Escape the mention list after creating a new prompt file
        },
        description: "新しい.promptファイルを作成",
      });
    } else if (subMenuTitle === "ルールファイルを添付") {
      items.push({
        title: "新しいルールを追加",
        type: "action",
        action: () => {
          void ideMessenger.request("config/addLocalWorkspaceBlock", {
            blockType: "rules",
          });
          const { tr } = propEditor.view.state;
          const text = tr.doc.textBetween(0, tr.selection.from);
          const start = text.lastIndexOf("@");
          if (start !== -1) {
            propEditor.view.dispatch(
              tr.delete(start, tr.selection.from).scrollIntoView(),
            );
          }
          propOnClose(); // Escape the mention list after creating a new rule
        },
        description: "ルールファイルを作成",
      });
    }
    return {
      loadingSubmenuItem: items.find((item) => item.id === "loading"),
      allItems: items.filter((item) => item.id !== "loading"),
    };
    // dispatch / ideMessenger は参照安定。props は effect 外で destructuring 済み
  }, [
    subMenuTitle,
    propItems,
    propEditor,
    propOnClose,
    dispatch,
    ideMessenger,
  ]);

  const queryInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (queryInputRef.current) {
      queryInputRef.current.focus();
    }
  }, [querySubmenuItem, queryInputRef]);

  const selectItem = (index: number) => {
    const item = allItems[index];

    if (item.type === "action" && item.action) {
      item.action();
      return;
    }

    if (
      item.type === "contextProvider" &&
      item.contextProvider?.type === "submenu"
    ) {
      setSubMenuTitle(item.description);
      if (item.id !== undefined && item.id !== "") {
        props.enterSubmenu?.(props.editor, item.id);
      }
      return;
    }

    if (item.contextProvider?.type === "query") {
      // update editor to complete context provider title
      const { tr } = props.editor.view.state;
      const text = tr.doc.textBetween(0, tr.selection.from);
      const partialText = text.slice(text.lastIndexOf("@") + 1);
      const remainingText = item.title.slice(partialText.length);
      props.editor.view.dispatch(
        tr.insertText(remainingText, tr.selection.from),
      );

      setSubMenuTitle(item.description);
      setQuerySubmenuItem(item);
      return;
    }

    if (item.type === "file" && item.query !== undefined && item.query !== "") {
      void isItemTooBig(item.type, item.query).then(
        ([fileExceeds, fileSize]) => {
          handleItemTooBig(fileExceeds, fileSize, item);
        },
      );
    } else {
      props.command({ ...item, itemType: item.type });
    }
  };

  const totalItems = allItems.length;

  const itemElementsRef = useRef<(HTMLButtonElement | null)[]>([]);

  const upHandler = () => {
    setSelectedIndex((prevIndex) => {
      const newIndex = prevIndex - 1 >= 0 ? prevIndex - 1 : 0;
      itemElementsRef.current[newIndex]?.scrollIntoView({
        behavior: "instant" as ScrollBehavior,
        block: "nearest",
      });
      return newIndex;
    });
  };

  const downHandler = () => {
    setSelectedIndex((prevIndex) => {
      const newIndex = prevIndex + 1 < totalItems ? prevIndex + 1 : prevIndex;
      itemElementsRef.current[newIndex]?.scrollIntoView({
        behavior: "instant" as ScrollBehavior,
        block: "nearest",
      });
      return newIndex;
    });
  };

  const enterHandler = () => {
    selectItem(selectedIndex);
  };

  const [prevAllItems, setPrevAllItems] = useState(allItems);
  if (allItems !== prevAllItems) {
    // リスト変更時に選択インデックスをリセットする。
    // effect で setState せず、render 中に state を調整する React 公式パターン。
    setPrevAllItems(allItems);
    setSelectedIndex(0);
  }

  useImperativeHandle(props.ref, () => ({
    onKeyDown: ({ event }: { event: KeyboardEvent }) => {
      if (event.key === "ArrowUp") {
        upHandler();
        return true;
      }

      if (event.key === "ArrowDown") {
        downHandler();
        return true;
      }

      if (event.key === "Enter" || event.key === "Tab") {
        enterHandler();
        event.stopPropagation();
        event.preventDefault();
        return true;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        return true;
      }

      if (event.key === " ") {
        if (allItems.length === 1) {
          enterHandler();
          return true;
        }
      }

      return false;
    },
  }));

  const showFileIconForItem = (item: ComboBoxItem) => {
    return ["file", "code"].includes(item.type);
  };

  useEffect(() => {
    itemElementsRef.current = itemElementsRef.current.slice(0, allItems.length);
  }, [allItems]);

  return (
    <ItemsDiv>
      {querySubmenuItem ? (
        <span className="flex items-center gap-x-1">
          <QueryInput
            wrap="off"
            onClick={(e) => {
              e.stopPropagation();
            }}
            rows={1}
            ref={queryInputRef}
            placeholder={querySubmenuItem.description}
            onKeyDown={(e) => {
              if (!queryInputRef.current) {
                return;
              }
              if (e.key === "Enter") {
                if (e.shiftKey) {
                  queryInputRef.current.innerText += "\n";
                } else {
                  props.command({
                    ...querySubmenuItem,
                    itemType: querySubmenuItem.type,
                    query: queryInputRef.current.value,
                    label: `${querySubmenuItem.label}: ${queryInputRef.current.value}`,
                  });
                }
              } else if (e.key === "Escape") {
                setQuerySubmenuItem(undefined);
                setSubMenuTitle(undefined);
              }
            }}
          />
          <Button
            variant="secondary"
            size="sm"
            className="m-0"
            disabled={!queryInputRef.current}
            onClick={() => {
              const input = queryInputRef.current;
              if (!input) {
                return;
              }
              props.command({
                ...querySubmenuItem,
                itemType: querySubmenuItem.type,
                query: input.value,
                label: `${querySubmenuItem.label}: ${input.value}`,
              });
            }}
          >
            ⏎
          </Button>
        </span>
      ) : (
        <>
          {subMenuTitle !== undefined && subMenuTitle !== "" && (
            <ItemDiv className="mb-2">{subMenuTitle}</ItemDiv>
          )}
          {loadingSubmenuItem && (
            <ItemDiv>
              <span className="flex w-full items-center justify-between">
                <div className="flex items-center justify-center">
                  <DropdownIcon item={loadingSubmenuItem} className="mr-2" />
                  <span>{loadingSubmenuItem.title}</span>
                  {"  "}
                </div>
                <span
                  style={{
                    color: lightGray,
                    float: "right",
                    textAlign: "right",
                    minWidth: "30px",
                  }}
                  className="ml-2 flex items-center overflow-hidden text-ellipsis whitespace-nowrap"
                >
                  {loadingSubmenuItem.description}
                </span>
              </span>
            </ItemDiv>
          )}
          {allItems.length ? (
            allItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <ItemDiv
                  as="button"
                  ref={(el) => {
                    itemElementsRef.current[index] = el;
                  }}
                  className={`item cursor-pointer ${isSelected ? "is-selected" : ""}`}
                  key={`${item.type}-${item.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectItem(index);
                  }}
                  onMouseEnter={() => {
                    setSelectedIndex(index);
                  }}
                  data-testid="context-provider-dropdown-item"
                >
                  <span className="flex w-full items-center justify-between">
                    <div className="flex items-center justify-center">
                      {showFileIconForItem(item) ? (
                        <FileIcon
                          height="20px"
                          width="20px"
                          filename={item.description}
                        />
                      ) : (
                        <DropdownIcon item={item} className="mr-2" />
                      )}
                      <span title={item.id} className="whitespace-nowrap">
                        {item.title}
                      </span>
                      {"  "}
                    </div>
                    <span
                      style={{
                        color: lightGray,
                        float: "right",
                        textAlign: "right",
                        opacity:
                          (subMenuTitle !== undefined && subMenuTitle !== "") ||
                          item.type !== "contextProvider"
                            ? 1
                            : isSelected
                              ? 1
                              : 0,
                        minWidth: "30px",
                      }}
                      className="ml-2 flex items-center overflow-hidden text-ellipsis whitespace-nowrap"
                    >
                      {item.description}
                      {item.type === "contextProvider" &&
                        item.contextProvider?.type === "submenu" && (
                          <ArrowRightIcon
                            className="ml-2 shrink-0"
                            width="1.2em"
                            height="1.2em"
                          />
                        )}
                      {item.subActions?.map((subAction) => (
                        <HeaderButtonWithToolTip
                          key={subAction.label}
                          onClick={(e) => {
                            subAction.action(item);
                            e.stopPropagation();
                            e.preventDefault();
                            props.onClose();
                          }}
                          text={undefined}
                        >
                          <ResolvedItemIcon
                            icon={getIconFromDropdownItem(
                              subAction.icon,
                              "action",
                            )}
                          />
                        </HeaderButtonWithToolTip>
                      ))}
                    </span>
                  </span>
                </ItemDiv>
              );
            })
          ) : (
            <ItemDiv className="item whitespace-nowrap">結果なし</ItemDiv>
          )}
        </>
      )}
    </ItemsDiv>
  );
};
export default AtMentionDropdown;
