// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { ChatBubbleLeftIcon } from "@heroicons/react/24/outline";
import type { NodeViewProps } from "@tiptap/react";
import { useContext } from "react";
import { IdeMessengerContext } from "../../../../../context/IdeMessenger";
import { ExpandableToolbarPreview } from "../../components/ExpandableToolbarPreview";
import { NodeViewWrapper } from "../../components/NodeViewWrapper";
import type { PromptBlockAttributes } from "./PromptBlock";

/**
 * Component for prompt blocks in the Tiptap editor
 */
export const PromptBlockPreview = ({
  node,
  selected,
  editor,
}: NodeViewProps) => {
  const { item, inputId } = node.attrs as PromptBlockAttributes;

  const ideMessenger = useContext(IdeMessengerContext);

  const handleTitleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    ideMessenger.post("showVirtualFile", {
      content: item.content,
      name: item.name,
    });
  };

  const handleDelete = () => {
    editor.commands.clearPrompt();
  };

  return (
    <NodeViewWrapper>
      <ExpandableToolbarPreview
        initiallyHidden={false}
        isSelected={selected}
        title={item.name}
        icon={<ChatBubbleLeftIcon className="h-3 w-3 pr-0.5 pl-1" />}
        inputId={inputId}
        itemId={item.id.itemId}
        onDelete={handleDelete}
        onTitleClick={!item.content ? undefined : handleTitleClick}
      >
        {!item.content ? null : (
          <div
            className="px-3 py-1 whitespace-pre-wrap"
            contentEditable={false}
          >
            {item.content}
          </div>
        )}
      </ExpandableToolbarPreview>
    </NodeViewWrapper>
  );
};
