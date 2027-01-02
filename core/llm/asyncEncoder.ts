// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import path from "path";

import workerpool from "workerpool";

export interface AsyncEncoder {
  encode(text: string): Promise<number[]>;
  decode(tokens: number[]): Promise<string>;
  close(): Promise<void>;
}

// workerpool の exec は Promise<any> を返すため、ワーカー応答の形を境界で検証する
async function execEncode(
  pool: workerpool.Pool,
  text: string,
): Promise<number[]> {
  const result: unknown = await pool.exec("encode", [text]);
  if (
    !Array.isArray(result) ||
    !result.every((token) => typeof token === "number")
  ) {
    throw new Error(
      "トークナイザワーカーの encode 応答が数値配列ではありません",
    );
  }
  return result;
}

async function execDecode(
  pool: workerpool.Pool,
  tokens: number[],
): Promise<string> {
  const result: unknown = await pool.exec("decode", [tokens]);
  if (typeof result !== "string") {
    throw new Error("トークナイザワーカーの decode 応答が文字列ではありません");
  }
  return result;
}

export class LlamaAsyncEncoder implements AsyncEncoder {
  private readonly workerPool: workerpool.Pool;

  constructor() {
    this.workerPool = workerpool.pool(
      workerCodeFilePath("llamaTokenizerWorkerPool.mjs"),
    );
  }

  async encode(text: string): Promise<number[]> {
    return execEncode(this.workerPool, text);
  }

  async decode(tokens: number[]): Promise<string> {
    return execDecode(this.workerPool, tokens);
  }

  // TODO: this should be called somewhere before exit or potentially with a shutdown hook
  public async close(): Promise<void> {
    await this.workerPool.terminate();
  }
}

// this class does not yet do anything asynchronous
export class GPTAsyncEncoder implements AsyncEncoder {
  private readonly workerPool: workerpool.Pool;

  constructor() {
    this.workerPool = workerpool.pool(
      workerCodeFilePath("tiktokenWorkerPool.mjs"),
    );
  }

  async encode(text: string): Promise<number[]> {
    return execEncode(this.workerPool, text);
  }

  async decode(tokens: number[]): Promise<string> {
    return execDecode(this.workerPool, tokens);
  }

  // TODO: this should be called somewhere before exit or potentially with a shutdown hook
  public async close(): Promise<void> {
    await this.workerPool.terminate();
  }
}

function workerCodeFilePath(workerFileName: string): string {
  return path.join(__dirname, workerFileName);
}
