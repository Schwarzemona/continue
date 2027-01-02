// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { FromWebviewProtocol, ToWebviewProtocol } from "core/protocol";
import type { IMessenger, Message } from "core/protocol/messenger";
import { v4 as uuidv4 } from "uuid";
import type * as vscode from "vscode";

export class VsCodeWebviewProtocol implements IMessenger<
  FromWebviewProtocol,
  ToWebviewProtocol
> {
  listeners = new Map<keyof FromWebviewProtocol, ((message: any) => any)[]>();

  send(messageType: string, data: any, messageId?: string): string {
    const id = messageId ?? uuidv4();
    // 公開シグネチャは IMessenger 互換のため any のままにし、送信境界で unknown へ寄せる。
    const payload: unknown = data;
    this.webview?.postMessage({
      messageType,
      data: payload,
      messageId: id,
    });
    return id;
  }

  on<T extends keyof FromWebviewProtocol>(
    messageType: T,
    handler: (
      message: Message<FromWebviewProtocol[T][0]>,
    ) => Promise<FromWebviewProtocol[T][1]> | FromWebviewProtocol[T][1],
  ): void {
    if (!this.listeners.has(messageType)) {
      this.listeners.set(messageType, []);
    }
    this.listeners.get(messageType)?.push(handler);
  }

  _webview?: vscode.Webview;
  _webviewListener?: vscode.Disposable;
  private readonly pendingRequestDisposables: vscode.Disposable[] = [];

  get webview(): vscode.Webview | undefined {
    return this._webview;
  }

  set webview(webView: vscode.Webview) {
    this._webview = webView;
    this._webviewListener?.dispose();
    for (const disposable of this.pendingRequestDisposables) {
      disposable.dispose();
    }
    this.pendingRequestDisposables.length = 0;

    const handleMessage = async (msg: Message): Promise<void> => {
      if (!("messageType" in msg) || !("messageId" in msg)) {
        throw new Error(
          `無効な webview プロトコルメッセージです: ${JSON.stringify(msg)}`,
        );
      }

      const respond = (message: unknown) =>
        this.send(msg.messageType, message, msg.messageId);

      const handlers =
        this.listeners.get(msg.messageType as keyof FromWebviewProtocol) ?? [];
      for (const handler of handlers) {
        try {
          const response: unknown = await handler(msg);
          // For generator types e.g. llm/streamChat
          if (isAsyncIterator(response)) {
            let next = await response.next();
            while (next.done !== true) {
              respond({
                done: false,
                content: next.value,
                status: "success",
              });
              next = await response.next();
            }
            respond({
              done: true,
              content: next.value,
              status: "success",
            });
          } else {
            respond({ done: true, content: response, status: "success" });
          }
        } catch (e) {
          const error = e instanceof Error ? e : new Error(String(e));
          const cause = (error as Error & { cause?: unknown }).cause;
          const stringified = JSON.stringify({ msg }, null, 2);
          console.error(
            `Error handling webview message: ${stringified}\n\n${error}`,
          );

          let message = error.message;
          if (isConnectTimeoutError(cause)) {
            message = `接続がタイムアウトしました。接続に時間がかかる場合は、configで"requestOptions": { "timeout": 10000 }を設定してタイムアウト時間を延長できます。詳細な設定リファレンスはこちらです:https://docs.continue.dev/reference/config`;
          } else if (isEconnrefused(cause)) {
            message = `接続が拒否されました。指定されたURLでサーバーが実行されていない可能性があります。独自のサーバーを使用している場合は、config.jsonで"apiBase"パラメータを設定する必要があるかもしれません。例えば、こちらのようにOpenAI互換サーバーをセットアップできます:https://docs.continue.dev/reference/Model%20Providers/openai#openai-compatible-servers--apis`;
          } else if (isErrorLike(cause)) {
            message = `リクエストが"${cause.name}":"${cause.message}"で失敗しました。Continueの設定で問題が発生している場合は、トラブルシューティングガイドを参照してください。`;
          }

          respond({ done: true, error: message, status: "error" });

          if (
            stringified.includes("llm/streamChat") ||
            stringified.includes("chatDescriber/describe")
          ) {
            return;
          }
        }
      }
    };

    this._webviewListener = this._webview.onDidReceiveMessage(handleMessage);
  }

  constructor() {
    // no-op: 初期化はフィールドの初期化子で行うため、構築時の追加処理は持たない
  }

  invoke<T extends keyof FromWebviewProtocol>(
    _messageType: T,
    _data: FromWebviewProtocol[T][0],
    _messageId?: string,
  ): FromWebviewProtocol[T][1] {
    throw new Error("メソッドが実装されていません。");
  }

  onError(_handler: (message: Message, error: Error) => void): void {
    throw new Error("メソッドが実装されていません。");
  }

  public request<T extends keyof ToWebviewProtocol>(
    messageType: T,
    data: ToWebviewProtocol[T][0],
    retry = true,
  ): Promise<ToWebviewProtocol[T][1]> {
    const messageId = uuidv4();
    return new Promise((resolve) => {
      void (async () => {
        if (retry) {
          let i = 0;
          while (!this.webview) {
            if (i >= 10) {
              resolve(undefined);
              return;
            }
            await new Promise((res) => setTimeout(res, i >= 5 ? 1000 : 500));
            i++;
          }
        }

        this.send(messageType, data, messageId);

        if (!this.webview) {
          if (!retry) {
            resolve(undefined);
          }
          return;
        }

        let settled = false;
        let disposable: vscode.Disposable | undefined;
        let timeout: ReturnType<typeof setTimeout> | undefined;

        const cleanup = () => {
          disposable?.dispose();
          if (timeout !== undefined) {
            clearTimeout(timeout);
          }
          if (disposable) {
            const index = this.pendingRequestDisposables.indexOf(disposable);
            if (index >= 0) {
              this.pendingRequestDisposables.splice(index, 1);
            }
          }
        };
        const settle = (value: ToWebviewProtocol[T][1] | undefined) => {
          if (settled) {
            return;
          }
          settled = true;
          cleanup();
          resolve(value);
        };

        disposable = this.webview.onDidReceiveMessage(
          (msg: Message<ToWebviewProtocol[T][1]>) => {
            if (msg.messageId === messageId) {
              settle(msg.data);
            }
          },
        );
        this.pendingRequestDisposables.push(disposable);
        timeout = setTimeout(() => {
          settle(undefined);
        }, 30_000);
      })();
    });
  }
}

// ハンドラの戻り値はプロトコルごとに型が異なるため unknown で受け、
// AsyncGenerator（llm/streamChat 等）だけをここで絞り込む。
// 判定は従来どおり Symbol.asyncIterator の有無で行い、next() の呼び出し方も変えない。
function isAsyncIterator(
  value: unknown,
): value is AsyncIterator<unknown, unknown> {
  if (
    (typeof value !== "object" || value === null) &&
    typeof value !== "function"
  ) {
    return false;
  }
  const candidate = value as { [Symbol.asyncIterator]?: unknown };
  return typeof candidate[Symbol.asyncIterator] === "function";
}

function isErrorLike(value: unknown): value is Error {
  return value instanceof Error;
}

function isConnectTimeoutError(value: unknown): value is Error {
  return isErrorLike(value) && value.name === "ConnectTimeoutError";
}

function isEconnrefused(value: unknown): value is Error & { code: string } {
  return isErrorLike(value) && "code" in value && value.code === "ECONNREFUSED";
}
