// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { streamResponse } from "@continuedev/fetch";
import type { SlashCommand } from "../../../index.js";
import { removeQuotesAndEscapes } from "../../../util/index.js";

const HttpSlashCommand: SlashCommand = {
  name: "http",
  description: "Call an HTTP endpoint to serve response",
  async *run({ ide: _ide, llm: _llm, input, params, fetch }) {
    const url: unknown = params?.url;
    if (typeof url !== "string" || url === "") {
      throw new Error("パラメータに URL が定義されていません");
    }
    // ContinueSDK.fetch は index.d.ts で Promise<any> と定義されているため、
    // 境界で unknown を経て Response として受け直す。
    const response = (await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: removeQuotesAndEscapes(input),
      }),
    })) as unknown as Response;

    // Stream the response
    if (response.body === null) {
      throw new Error("レスポンスボディが null です");
    }
    for await (const chunk of streamResponse(response)) {
      yield chunk;
    }
  },
};

export default HttpSlashCommand;
