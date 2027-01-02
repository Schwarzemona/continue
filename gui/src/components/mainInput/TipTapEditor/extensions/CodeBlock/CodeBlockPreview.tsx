// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { NodeViewProps } from "@tiptap/react";
import type { ContextItemWithId } from "core";
import { ctxItemToRifWithContents } from "core/commands/util";
import { dedent, getMarkdownLanguageTagForFile } from "core/util";
import { use, useMemo } from "react";
import { vscBadgeBackground } from "../../../..";
import { IdeMessengerContext } from "../../../../../context/IdeMessenger";
import FileIcon from "../../../../FileIcon";
import StyledMarkdownPreview from "../../../../StyledMarkdownPreview";
import { ExpandableToolbarPreview } from "../../components/ExpandableToolbarPreview";
import { NodeViewWrapper } from "../../components/NodeViewWrapper";

const backticksRegex = /`{3,}/gm;

/**
 * node.attrs は TipTap 側では any で、属性の既定値が "" のため、item が
 * 欠けたノードでは文字列が入る。使うフィールドだけ検証してから扱う。
 */
function isContextItemWithId(value: unknown): value is ContextItemWithId {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const id = item.id;
  return (
    typeof item.content === "string" &&
    typeof item.name === "string" &&
    typeof item.description === "string" &&
    typeof id === "object" &&
    id !== null &&
    typeof (id as Record<string, unknown>).providerTitle === "string" &&
    typeof (id as Record<string, unknown>).itemId === "string"
  );
}

/**
 * Component for displaying a code block in the TipTap editor
 */
export const CodeBlockPreview = ({
  node,
  deleteNode,
  selected,
}: NodeViewProps) => {
  const item: unknown = node.attrs.item;
  const inputId: unknown = node.attrs.inputId;
  const ideMessenger = use(IdeMessengerContext);

  const validItem = isContextItemWithId(item) ? item : undefined;

  const content = useMemo(() => {
    return validItem ? dedent`${validItem.content}` : "";
  }, [validItem]);

  const fence = useMemo(() => {
    const backticks = content.match(backticksRegex);
    return backticks ? `${backticks.sort().at(-1)}\`` : "```";
  }, [content]);

  const handleTitleClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!validItem) {
      return;
    }
    if (
      validItem.id.providerTitle === "file" &&
      validItem.uri?.value !== undefined &&
      validItem.uri.value !== ""
    ) {
      ideMessenger.post("showFile", {
        filepath: validItem.uri.value,
      });
    } else if (validItem.id.providerTitle === "code") {
      const rif = ctxItemToRifWithContents(validItem, true);
      void ideMessenger.ide.showLines(
        rif.filepath,
        rif.range.start.line,
        rif.range.end.line,
      );
    } else {
      ideMessenger.post("showVirtualFile", {
        content: validItem.content,
        name: validItem.name,
      });
    }
  };

  if (!validItem) {
    return null;
  }

  return (
    <NodeViewWrapper>
      <ExpandableToolbarPreview
        isSelected={selected}
        title={validItem.name}
        icon={<FileIcon height="16px" width="16px" filename={validItem.name} />}
        inputId={typeof inputId === "string" ? inputId : undefined}
        itemId={validItem.id.itemId}
        onDelete={() => {
          deleteNode();
        }}
        borderColor={selected ? vscBadgeBackground : undefined}
        onTitleClick={handleTitleClick}
      >
        {!content ? null : (
          <StyledMarkdownPreview
            source={`${fence}${getMarkdownLanguageTagForFile(validItem.name)} ${validItem.description}\n${content}\n${fence}`}
          />
        )}
      </ExpandableToolbarPreview>
    </NodeViewWrapper>
  );
};
