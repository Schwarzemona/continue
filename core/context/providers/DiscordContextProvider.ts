// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type {
  ContextItem,
  ContextProviderDescription,
  ContextProviderExtras,
  ContextSubmenuItem,
  FetchFunction,
  LoadSubmenuItemsArgs,
} from "../../index.js";
import { BaseContextProvider } from "../index.js";
import {
  asFetchResponse,
  asRecord,
  isRecord,
  numberValue,
  stringValue,
} from "../unknownValue.js";

//Define helper interfaces for Discord responses
export interface DiscordChannel {
  id: string;
  name?: string;
  icon?: string;
  topic?: string;
  type?: number;
  guild_id?: string;
}

interface DiscordMessage {
  id: string;
  content: string;
  // Discord API の応答由来のため欠損があり得る
  author?: {
    id: string;
    username: string;
  };
  timestamp: string;
}

type DiscordOptions = {
  discordKey?: string;
  guildId?: string;
};

function parseDiscordMessage(value: unknown): DiscordMessage | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = stringValue(value.id);
  const content = stringValue(value.content);
  const timestamp = stringValue(value.timestamp);
  if (id === undefined || content === undefined || timestamp === undefined) {
    return undefined;
  }
  const author = isRecord(value.author)
    ? {
        id: stringValue(value.author.id) ?? "",
        username: stringValue(value.author.username) ?? "",
      }
    : undefined;
  return { id, content, timestamp, author };
}

function parseDiscordChannel(value: unknown): DiscordChannel | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const id = stringValue(value.id);
  if (id === undefined) {
    return undefined;
  }
  return {
    id,
    name: stringValue(value.name),
    icon: stringValue(value.icon),
    topic: stringValue(value.topic),
    type: numberValue(value.type),
    guild_id: stringValue(value.guild_id),
  };
}

class DiscordContextProvider extends BaseContextProvider<DiscordOptions> {
  constructor(options?: unknown) {
    const record = asRecord(options);
    super({
      ...record,
      discordKey: stringValue(record.discordKey),
      guildId: stringValue(record.guildId),
    });
  }
  static description: ContextProviderDescription = {
    title: "discord",
    displayTitle: "Discord",
    description: "チャンネルを選択",
    type: "submenu",
  };

  private readonly baseUrl = "https://discord.com/api/v10";

  // Helper function to get the full fetch URL
  private getUrl(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  get deprecationMessage() {
    return "Discord コンテキストプロバイダーは非推奨になりました。代わりに Discord MCP (hub.docker.com/r/mcp/mcp-discord) の使用を検討してください。";
  }

  async fetchMessages(
    channelId: string,
    fetch: FetchFunction,
  ): Promise<DiscordMessage[]> {
    const url = this.getUrl(`/channels/${channelId}/messages`);
    // Fetch messages from the specified channel using the provided fetch function
    const response = asFetchResponse(
      await fetch(url, {
        headers: {
          Authorization: `Bot ${this.options.discordKey ?? ""}`,
          "Content-Type": "application/json",
        },
      }),
    );

    if (!response.ok) {
      throw new Error(`メッセージの取得に失敗しました: ${response.statusText}`);
    }

    const json: unknown = await response.json();
    if (!Array.isArray(json)) {
      throw new Error("Discord API の応答がメッセージ一覧ではありません");
    }
    return json
      .map(parseDiscordMessage)
      .filter((message) => message !== undefined);
  }

  async fetchChannels(fetch: FetchFunction): Promise<DiscordChannel[]> {
    const url = this.getUrl(`/guilds/${this.options.guildId ?? ""}/channels`);
    const response = asFetchResponse(
      await fetch(url, {
        headers: {
          Authorization: `Bot ${this.options.discordKey ?? ""}`,
          "Content-Type": "application/json",
        },
      }),
    );

    if (!response.ok) {
      throw new Error(`チャンネルの取得に失敗しました: ${response.statusText}`);
    }

    const json: unknown = await response.json();
    if (!Array.isArray(json)) {
      throw new Error("Discord API の応答がチャンネル一覧ではありません");
    }
    // Filter channels to only include text channels (type 0)
    return json
      .map(parseDiscordChannel)
      .filter((channel) => channel !== undefined)
      .filter((channel) => channel.type === 0);
  }

  async getContextItems(
    query: string,
    extras: ContextProviderExtras,
  ): Promise<ContextItem[]> {
    const channels = await this.fetchChannels(extras.fetch);

    // Find the channel by ID or name in the query string. If not found, use the first channel
    const selectedChannel = channels.find(
      (channel) => channel.id === query || channel.name === query,
    );

    const channelId: string | undefined =
      selectedChannel?.id ?? channels.at(0)?.id;
    if (channelId === undefined) {
      throw new Error("Discord のテキストチャンネルが見つかりません");
    }

    const parts = [
      "# Discord チャンネルのメッセージ",
      `Channel ID: ${channelId}`,
    ];
    const messages = await this.fetchMessages(channelId, extras.fetch);

    if (messages.length > 0) {
      parts.push("## メッセージ");
      // Format each message into a markdown string
      messages.forEach((message) => {
        parts.push(
          `### ${message.author?.username ?? "不明なユーザー"} on ${
            message.timestamp
          }\n\n${message.content}`,
        );
      });
    } else {
      parts.push("メッセージは見つかりませんでした。");
    }

    const content = parts.join("\n\n");

    return [
      {
        name: `チャンネル ${channelId} からのメッセージ`,
        content,
        description: "チャンネルからの最新メッセージ",
      },
    ];
  }

  async loadSubmenuItems(
    args: LoadSubmenuItemsArgs,
  ): Promise<ContextSubmenuItem[]> {
    const channels = await this.fetchChannels(args.fetch);

    return channels.map((channel) => ({
      id: channel.id,
      title:
        channel.name !== undefined && channel.name !== ""
          ? channel.name
          : `Channel ${channel.id}`,
      description: channel.topic ?? "",
    }));
  }
}

export default DiscordContextProvider;
