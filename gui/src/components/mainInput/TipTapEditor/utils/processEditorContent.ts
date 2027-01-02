// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import Image from "@tiptap/extension-image";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";
import type { JSONContent } from "@tiptap/react";
import type {
  ContextItemWithId,
  MessagePart,
  RangeInFile,
  TextMessagePart,
} from "core";
import { ctxItemToRifWithContents } from "core/commands/util";
import { getUriDescription } from "core/util/uri";
import { CodeBlock } from "../extensions/CodeBlock/CodeBlock";
import { Mention } from "../extensions/Mention";
import { PromptBlock } from "../extensions/Prompt/PromptBlock";
import type { GetContextRequest } from "./types";

interface MentionAttrs {
  label: string;
  id: string;
  itemType?: string;
  query?: string;
  renderInlineAs?: string;
}

function resolvePromptBlock(p: JSONContent): string | undefined {
  const item: unknown = p.attrs?.item;
  if (
    typeof item === "object" &&
    item !== null &&
    "name" in item &&
    typeof item.name === "string"
  ) {
    return item.name;
  }
  return undefined;
}

function resolveParagraph(p: JSONContent): [string, GetContextRequest[]] {
  const contextRequests: GetContextRequest[] = [];

  const text = (p.content ?? [])
    .map((child) => {
      switch (child.type) {
        case Text.name:
          return child.text;
        case Mention.name: {
          const attrs = child.attrs as MentionAttrs;
          contextRequests.push({
            provider:
              attrs.itemType === "contextProvider"
                ? attrs.id
                : (attrs.itemType ?? attrs.id),
            query: attrs.query,
          });
          return attrs.renderInlineAs ?? attrs.label;
        }

        case undefined:
        default:
          console.warn("Unexpected child type", child.type);
          return "";
      }
    })
    .join("")
    .trimStart();

  return [text, contextRequests];
}

export function processEditorContent(editorState: JSONContent) {
  const contextRequests: GetContextRequest[] = [];
  const selectedCode: RangeInFile[] = [];
  let slashCommandName: string | undefined;

  const parts: MessagePart[] = [];
  for (const p of editorState.content ?? []) {
    switch (p.type) {
      case PromptBlock.name:
        slashCommandName = resolvePromptBlock(p);
        break;
      case Paragraph.name: {
        const [text, ctxItems] = resolveParagraph(p);

        contextRequests.push(...ctxItems);

        if (text) {
          // Merge with previous text part if possible
          if (parts[parts.length - 1]?.type === "text") {
            (parts[parts.length - 1] as TextMessagePart).text += `\n${text}`;
          } else {
            parts.push({ type: "text", text });
          }
        }
        break;
      }
      case CodeBlock.name: {
        const codeItem: unknown = p.attrs?.item;
        if (typeof codeItem !== "object" || codeItem === null) {
          console.warn("codeBlock has no item attribute");
          break;
        }

        const contextItem = codeItem as ContextItemWithId;
        const rif = ctxItemToRifWithContents(contextItem, true);
        selectedCode.push(rif);

        // If editing, only include in selectedCode
        if (contextItem.editing === true) {
          break;
        }

        const { extension, relativePathOrBasename } = getUriDescription(
          rif.filepath,
          window.workspacePaths ?? [],
        );
        const codeText = `\n\`\`\`${extension} ${relativePathOrBasename} (${rif.range.start.line + 1}-${rif.range.end.line + 1})\n${contextItem.content}\n\`\`\`\n`;

        if (parts[parts.length - 1]?.type === "text") {
          (parts[parts.length - 1] as TextMessagePart).text += `\n${codeText}`;
        } else {
          parts.push({ type: "text", text: codeText });
        }
        break;
      }
      case Image.name: {
        const src: unknown = p.attrs?.src;
        parts.push({
          type: "imageUrl",
          imageUrl: { url: typeof src === "string" ? src : "" },
        });
        break;
      }
      case undefined:
      default: {
        console.warn("Unexpected content type", p.type);
      }
    }
  }

  return { parts, contextRequests, selectedCode, slashCommandName };
}
