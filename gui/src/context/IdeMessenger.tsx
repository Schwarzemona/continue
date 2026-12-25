// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ChatMessage, IDE, PromptLog } from "core";
import type {
  FromWebviewProtocol,
  ToCoreProtocol,
  ToWebviewProtocol,
} from "core/protocol";
import type { Message } from "core/protocol/messenger";
import type {
  GeneratorReturnType,
  GeneratorYieldType,
  WebviewProtocolGeneratorMessage,
  WebviewSingleMessage,
  WebviewSingleProtocolMessage,
} from "core/protocol/util";
import { createContext } from "react";
import { v4 as uuidv4 } from "uuid";
import { MessageIde } from "./MessageIde";

interface VsCodeApi {
  postMessage(message: Message): void;
}

declare const vscode: VsCodeApi | undefined;

export interface IIdeMessenger {
  post<T extends keyof FromWebviewProtocol>(
    messageType: T,
    data: FromWebviewProtocol[T][0],
    messageId?: string,
    attempt?: number,
  ): void;

  respond<T extends keyof ToWebviewProtocol>(
    messageType: T,
    data: ToWebviewProtocol[T][1],
    messageId: string,
  ): void;

  request<T extends keyof FromWebviewProtocol>(
    messageType: T,
    data: FromWebviewProtocol[T][0],
    signal?: AbortSignal,
  ): Promise<WebviewSingleProtocolMessage<T>>;

  streamRequest<T extends keyof FromWebviewProtocol>(
    messageType: T,
    data: FromWebviewProtocol[T][0],
    cancelToken?: AbortSignal,
  ): AsyncGenerator<
    GeneratorYieldType<FromWebviewProtocol[T][1]>[],
    GeneratorReturnType<FromWebviewProtocol[T][1]> | undefined
  >;

  llmStreamChat(
    msg: ToCoreProtocol["llm/streamChat"][0],
    cancelToken: AbortSignal,
  ): AsyncGenerator<ChatMessage[], PromptLog | undefined>;

  ide: IDE;
}

export class IdeMessenger implements IIdeMessenger {
  ide: IDE;

  constructor() {
    this.ide = new MessageIde(
      async (messageType, data) => {
        const result = await this.request(messageType, data);
        if (result.status === "error") {
          throw new Error(result.error);
        }
        return result.content;
      },
      () => {
        // no-op: MessageIde の onError は使わず、request の error 結果で処理する
      },
    );
  }

  private _postToIde(
    messageType: string,
    data: unknown,
    messageId: string = uuidv4(),
  ) {
    if (typeof vscode === "undefined") {
      console.log(
        "Unable to send message: vscode is undefined",
        messageType,
        data,
      );
      return;
    }

    const msg: Message = {
      messageId,
      messageType,
      data,
    };

    vscode.postMessage(msg);
  }

  post<T extends keyof FromWebviewProtocol>(
    messageType: T,
    data: FromWebviewProtocol[T][0],
    messageId?: string,
    attempt = 0,
  ) {
    try {
      this._postToIde(messageType, data, messageId);
    } catch (error) {
      if (attempt < 5) {
        console.log(`Attempt ${attempt} failed. Retrying...`);
        setTimeout(
          () => {
            this.post(messageType, data, messageId, attempt + 1);
          },
          Math.pow(2, attempt) * 1000,
        );
      } else {
        console.error(
          "Max attempts reached. Message could not be sent.",
          error,
        );
      }
    }
  }

  respond<T extends keyof ToWebviewProtocol>(
    messageType: T,
    data: ToWebviewProtocol[T][1],
    messageId: string,
  ) {
    this._postToIde(messageType, data, messageId);
  }

  request<T extends keyof FromWebviewProtocol>(
    messageType: T,
    data: FromWebviewProtocol[T][0],
    signal?: AbortSignal,
  ): Promise<WebviewSingleMessage<T>> {
    const messageId = uuidv4();

    return new Promise((resolve) => {
      let settled = false;

      const handler = (event: MessageEvent) => {
        const msg = event.data as { messageId?: string; data?: unknown };
        if (msg?.messageId === messageId) {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          resolve(msg.data as WebviewSingleMessage<T>);
        }
      };

      const handleAbort = () => {
        if (settled) {
          return;
        }
        settled = true;
        this.post("abort", undefined, messageId);
        cleanup();
        resolve({
          done: true,
          status: "error",
          error: "リクエストが中断されました",
        });
      };

      const cleanup = () => {
        window.removeEventListener("message", handler);
        signal?.removeEventListener("abort", handleAbort);
      };

      window.addEventListener("message", handler);
      signal?.addEventListener("abort", handleAbort);

      if (signal?.aborted) {
        handleAbort();
        return;
      }

      this.post(messageType, data, messageId);
    });
  }

  /**
   * Because of weird type stuff, we're actually yielding an array of the things
   * that are streamed. For example, if the return type here says
   * AsyncGenerator<ChatMessage>, then it's actually AsyncGenerator<ChatMessage[]>.
   * This needs to be handled by the caller.
   *
   * Using unknown for now to make this more explicit
   */
  async *streamRequest<T extends keyof FromWebviewProtocol>(
    messageType: T,
    data: FromWebviewProtocol[T][0],
    cancelToken?: AbortSignal,
  ): AsyncGenerator<
    GeneratorYieldType<FromWebviewProtocol[T][1]>[],
    GeneratorReturnType<FromWebviewProtocol[T][1]> | undefined
  > {
    const messageId = uuidv4();

    if (cancelToken?.aborted) {
      this.post("abort", undefined, messageId);
      return undefined;
    }

    const buffer: GeneratorYieldType<FromWebviewProtocol[T][1]>[] = [];
    let index = 0;
    let done = false;
    let aborted = false;
    let error: string | null = null;
    let returnVal: GeneratorReturnType<FromWebviewProtocol[T][1]> | undefined =
      undefined;
    let notify: (() => void) | undefined;

    const wake = () => {
      const resolve = notify;
      notify = undefined;
      resolve?.();
    };

    const handler = (event: MessageEvent) => {
      const msg = event.data as Message<WebviewProtocolGeneratorMessage<T>>;
      if (msg?.messageId !== messageId) {
        return;
      }

      const responseData = msg.data;
      if ("error" in responseData) {
        error = responseData.error;
        cleanup();
        wake();
        return;
      }

      if (responseData.done) {
        done = true;
        returnVal = responseData.content;
        cleanup();
        wake();
        return;
      }

      buffer.push(responseData.content);
      wake();
    };

    const handleAbort = () => {
      if (aborted) {
        return;
      }
      aborted = true;
      this.post("abort", undefined, messageId);
      wake();
    };

    const cleanup = () => {
      window.removeEventListener("message", handler);
      cancelToken?.removeEventListener("abort", handleAbort);
    };

    window.addEventListener("message", handler);
    cancelToken?.addEventListener("abort", handleAbort);
    this.post(messageType, data, messageId);

    try {
      while (!done && !aborted && !error) {
        if (buffer.length > index) {
          const chunks = buffer.slice(index);
          index = buffer.length;
          yield chunks;
          continue;
        }
        await new Promise<void>((resolve) => {
          notify = resolve;
        });
      }

      if (buffer.length > index) {
        const chunks = buffer.slice(index);
        yield chunks;
      }

      if (error) {
        throw new Error(error);
      }

      return returnVal;
    } finally {
      cleanup();
    }
  }

  async *llmStreamChat(
    msg: ToCoreProtocol["llm/streamChat"][0],
    cancelToken: AbortSignal,
  ): AsyncGenerator<ChatMessage[], PromptLog | undefined> {
    const gen = this.streamRequest("llm/streamChat", msg, cancelToken);

    let next = await gen.next();
    while (!next.done) {
      yield next.value;
      next = await gen.next();
    }
    return next.value;
  }
}

export const IdeMessengerContext = createContext<IIdeMessenger>(
  new IdeMessenger(),
);

export const IdeMessengerProvider: React.FC<{
  children: React.ReactNode;
  messenger?: IIdeMessenger;
}> = ({ children, messenger = new IdeMessenger() }) => {
  return (
    <IdeMessengerContext value={messenger}>{children}</IdeMessengerContext>
  );
};
