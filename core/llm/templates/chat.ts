// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ChatMessage } from "../../index.js";
import { stripImages } from "../../util/messageContent.js";

function templateFactory(
  systemMessage: (msg: ChatMessage) => string,
  userPrompt: string,
  assistantPrompt: string,
  separator: string,
  prefix?: string,
  emptySystemMessage?: string,
): (msgs: ChatMessage[]) => string {
  return (msgs: ChatMessage[]) => {
    let prompt = prefix ?? "";

    // Skip assistant messages at the beginning
    while (msgs.length > 0 && msgs[0].role === "assistant") {
      msgs.shift();
    }

    if (msgs.length > 0 && msgs[0].role === "system") {
      const systemMsg = msgs.shift();
      if (systemMsg) {
        prompt += systemMessage(systemMsg);
      }
    } else if (emptySystemMessage !== undefined && emptySystemMessage !== "") {
      prompt += emptySystemMessage;
    }

    for (let i = 0; i < msgs.length; i++) {
      const msg = msgs[i];
      prompt += msg.role === "user" ? userPrompt : assistantPrompt;
      // msg.content は string | MessagePart[]。配列のまま補間すると
      // [object Object] になるため、テキスト部分だけを取り出す
      prompt += stripImages(msg.content);
      if (i < msgs.length - 1) {
        prompt += separator;
      }
    }

    if (msgs.length > 0 && msgs[msgs.length - 1].role === "user") {
      prompt += separator;
      prompt += assistantPrompt;
    }

    return prompt;
  };
}

const chatmlTemplateMessages = templateFactory(
  (msg) => `<|im_start|>${msg.role}\n${stripImages(msg.content)}<|im_end|>\n`,
  "<|im_start|>user\n",
  "<|im_start|>assistant\n",
  "<|im_end|>\n",
);

export { chatmlTemplateMessages };
