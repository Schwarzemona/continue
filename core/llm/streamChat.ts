// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { fetchwithRequestOptions } from "@continuedev/fetch";
import type { ChatMessage, IDE, PromptLog } from "..";
import type { ConfigHandler } from "../config/ConfigHandler";
import type { FromCoreProtocol, ToCoreProtocol } from "../protocol";
import type { IMessenger, Message } from "../protocol/messenger";

import { TTS } from "../util/tts";

// FetchFunction の init は any のため、fetchwithRequestOptions が受ける
// node-fetch 側の RequestInit で受ける
type FetchInit = Parameters<typeof fetchwithRequestOptions>[1];

function isPromptLog(value: unknown): value is PromptLog {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const log = value as Record<string, unknown>;
  return (
    typeof log.modelTitle === "string" &&
    typeof log.modelProvider === "string" &&
    typeof log.prompt === "string" &&
    typeof log.completion === "string"
  );
}

export async function* llmStreamChat(
  configHandler: ConfigHandler,
  abortController: AbortController,
  msg: Message<ToCoreProtocol["llm/streamChat"][0]>,
  ide: IDE,
  messenger: IMessenger<ToCoreProtocol, FromCoreProtocol>,
): AsyncGenerator<ChatMessage, PromptLog> {
  const { config } = await configHandler.loadConfig();
  if (!config) {
    throw new Error("設定が読み込まれていません");
  }

  // Stop TTS on new StreamChat
  if (config.experimental?.readResponseTTS === true) {
    void TTS.kill();
  }

  const {
    legacySlashCommandData,
    completionOptions,
    messages,
    messageOptions,
  } = msg.data;

  const model = config.selectedModelByRole.chat;

  if (!model) {
    throw new Error("チャットモデルが選択されていません");
  }

  // Log to return in case of error
  const errorPromptLog = {
    modelTitle: model.title ?? model.model,
    modelProvider: model.underlyingProviderName,
    completion: "",
    prompt: "",
    completionOptions: {
      ...msg.data.completionOptions,
      model: model.model,
    },
  };

  // 例外処理は GUI 側へ移済みのため、ここでは wrap しない
  if (legacySlashCommandData) {
    const { command, contextItems, historyIndex, input, selectedCode } =
      legacySlashCommandData;
    const slashCommand = config.slashCommands.find(
      (sc) => sc.name === command.name,
    );
    if (!slashCommand) {
      throw new Error(`Unknown slash command ${command.name}`);
    }
    if (!slashCommand.run) {
      console.error(
        `Slash command ${command.name} (${command.source}) has no run function`,
      );
      throw new Error(`Slash command not found`);
    }

    const gen = slashCommand.run({
      input,
      history: messages,
      llm: model,
      contextItems,
      params: command.params,
      ide,
      addContextItem: (item) => {
        void messenger.request("addContextItem", {
          item,
          historyIndex,
        });
      },
      selectedCode,
      config,
      fetch: (url: string | URL, init?: FetchInit) =>
        fetchwithRequestOptions(
          url,
          {
            ...init,
            signal: abortController.signal,
          },
          model.requestOptions,
        ),
      completionOptions,
      abortController,
    });
    let next = await gen.next();
    while (next.done !== true) {
      if (abortController.signal.aborted) {
        next = await gen.return(errorPromptLog);
        break;
      }
      if (next.value !== undefined && next.value !== "") {
        yield {
          role: "assistant",
          content: next.value,
        };
      }
      next = await gen.next();
    }
    if (next.done !== true) {
      throw new Error("ここには到達しないはずです");
    }

    // SlashCommand.run の AsyncGenerator は戻り値型が any で、PromptLog を
    // 返さない実装もあり得る。形が合わなければエラー用ログで代替する
    const promptLog: unknown = next.value;
    return isPromptLog(promptLog) ? promptLog : errorPromptLog;
  }
  const gen = model.streamChat(
    messages,
    abortController.signal,
    completionOptions,
    messageOptions,
  );
  let next = await gen.next();
  while (next.done !== true) {
    if (abortController.signal.aborted) {
      next = await gen.return(errorPromptLog);
      break;
    }

    const chunk = next.value;

    yield chunk;
    next = await gen.next();
  }
  if (
    config.experimental?.readResponseTTS === true &&
    "completion" in next.value
  ) {
    void TTS.read(next.value.completion);
  }

  if (next.done !== true) {
    throw new Error("ここには到達しないはずです");
  }

  return next.value;
}
