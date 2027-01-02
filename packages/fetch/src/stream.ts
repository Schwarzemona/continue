// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export async function* toAsyncIterable(
  nodeReadable: NodeJS.ReadableStream,
): AsyncGenerator<Uint8Array> {
  for await (const chunk of nodeReadable) {
    yield chunk as Uint8Array;
  }
}

export async function* streamResponse(
  response: Response,
): AsyncGenerator<string> {
  if (response.status === 499) {
    return; // In case of client-side cancellation, just return
  }

  if (response.status !== 200) {
    throw new Error(await response.text());
  }

  if (!response.body) {
    throw new Error("レスポンスボディが返されませんでした");
  }

  // Get the major version of Node.js
  const nodeMajorVersion = parseInt(process.versions.node.split(".")[0], 10);
  let chunks = 0;

  try {
    if (nodeMajorVersion >= 20) {
      // Use the new API for Node 20 and above
      // ReadableStream.from は Node 20+ の API で、DOM lib の型にはまだない。
      const stream = (
        ReadableStream as unknown as {
          from: (
            iterable: AsyncIterable<Uint8Array>,
          ) => ReadableStream<BufferSource>;
        }
      ).from(response.body);
      for await (const chunk of stream.pipeThrough(
        new TextDecoderStream("utf-8"),
      )) {
        yield chunk;
        chunks++;
      }
    } else {
      // Fallback for Node versions below 20
      // Streaming with this method doesn't work as version 20+ does
      const decoder = new TextDecoder("utf-8");
      const nodeStream = response.body as unknown as NodeJS.ReadableStream;
      for await (const chunk of toAsyncIterable(nodeStream)) {
        yield decoder.decode(chunk, { stream: true });
        chunks++;
      }
    }
  } catch (e) {
    if (e instanceof Error) {
      if (e.name.startsWith("AbortError")) {
        return; // In case of client-side cancellation, just return
      }
      if (e.message.toLowerCase().includes("premature close")) {
        // Premature close can happen for various reasons, including:
        // - Malformed chunks of data received from the server
        // - The server closed the connection before sending the complete response
        // - Long delays from the server during streaming
        // - 'Keep alive' header being used in combination with an http agent and a set, low number of maxSockets
        if (chunks === 0) {
          throw new Error(
            "データを受信する前にストリームが閉じられました。もう一度お試しください。(Premature Close)",
            { cause: e },
          );
        } else {
          throw new Error(
            "ストリームの途中でレスポンスがキャンセルされました。もう一度お試しください。(Premature Close)。",
            { cause: e },
          );
        }
      }
    }
    throw e;
  }
}

/**
 * サーバーが SSE の data 内で返したエラー。JSON の解析失敗と区別するために使う。
 */
export class StreamingResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StreamingResponseError";
  }
}

/**
 * 注意: 以下のメッセージには英語の原文を併記している。
 * core (retry.ts / withExponentialBackoff.ts) と gui (StreamError.tsx) は
 * エラーメッセージを小文字化して "malformed json" を検索し、再試行や
 * 「プロバイダーが過負荷」表示の判定を行っている。日本語だけのメッセージだと
 * この判定が機能しなくなるため、英語の原文も残す
 * (Premature Close の併記と同じ方針)。
 */

// JSON.parse の結果が truthy かどうか。falsy な JSON 値
// (null / false / 0 / "") を従来どおり除外するために明示する。
function isTruthyJsonValue(value: unknown): boolean {
  return (
    value !== undefined &&
    value !== null &&
    value !== false &&
    value !== 0 &&
    value !== ""
  );
}

// Export for testing purposes
export function parseDataLine(line: string): unknown {
  const json = line.startsWith("data: ")
    ? line.slice("data: ".length)
    : line.slice("data:".length);

  try {
    const data: unknown = JSON.parse(json);
    const serverError: unknown =
      typeof data === "object" && data !== null && "error" in data
        ? data.error
        : undefined;
    if (isTruthyJsonValue(serverError)) {
      if (
        typeof serverError === "object" &&
        serverError !== null &&
        "message" in serverError
      ) {
        console.error("Error in streamed response:", serverError);
        throw new StreamingResponseError(
          `レスポンスのストリーミング中にエラーが発生しました (Error streaming response: ${String(serverError.message)})`,
        );
      }
      throw new StreamingResponseError(
        `レスポンスのストリーミング中にエラーが発生しました (Error streaming response: ${JSON.stringify(serverError)})`,
      );
    }

    return data;
  } catch (e) {
    // サーバー由来のエラーならそのまま再スローする
    if (e instanceof StreamingResponseError) {
      throw e;
    }
    // そうでなければ JSON 解析エラー
    throw new Error(
      `サーバーから不正な形式の JSON が送信されました (Malformed JSON sent from server): ${json}`,
      { cause: e },
    );
  }
}

function parseSseLine(line: string): { done: boolean; data: unknown } {
  if (line.startsWith("data:[DONE]") || line.startsWith("data: [DONE]")) {
    return { done: true, data: undefined };
  }
  if (line.startsWith("data:")) {
    return { done: false, data: parseDataLine(line) };
  }
  if (line.startsWith(": ping")) {
    return { done: true, data: undefined };
  }
  return { done: false, data: undefined };
}

// SSE のペイロードはプロバイダごとに形が異なり、ここでは形を検証できない。
// unknown 化すると利用側 (core / openai-adapters) の chunk.choices や
// event.type といった直接アクセスが全て型エラーになり、各利用箇所で
// cast か検証が必要になるため、利用側がそれぞれの型で受け取る境界として
// any のまま渡す。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function* streamSse(response: Response): AsyncGenerator<any> {
  let buffer = "";
  for await (const value of streamResponse(response)) {
    buffer += value;

    let position: number;
    while ((position = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, position);
      buffer = buffer.slice(position + 1);

      const { done, data } = parseSseLine(line);
      if (done) {
        break;
      }
      if (isTruthyJsonValue(data)) {
        yield data;
      }
    }
  }

  if (buffer.length > 0) {
    const { done, data } = parseSseLine(buffer);
    if (!done && isTruthyJsonValue(data)) {
      yield data;
    }
  }
}

export async function* streamJSON(response: Response): AsyncGenerator {
  let buffer = "";
  for await (const value of streamResponse(response)) {
    buffer += value;

    let position;
    while ((position = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, position);
      try {
        const data: unknown = JSON.parse(line);
        yield data;
      } catch (e) {
        throw new Error(
          `サーバーから不正な形式の JSON が送信されました (Malformed JSON sent from server): ${line}`,
          { cause: e },
        );
      }
      buffer = buffer.slice(position + 1);
    }
  }
}
