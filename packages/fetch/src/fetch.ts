// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { RequestOptions } from "@continuedev/config-types";
import followRedirects from "follow-redirects";
import { HttpProxyAgent } from "http-proxy-agent";
import { HttpsProxyAgent } from "https-proxy-agent";
import type { Agent as HttpsAgent } from "node:https";
import net from "node:net";
import tls from "node:tls";
import type { BodyInit, RequestInit } from "node-fetch";
import { Response } from "node-fetch";
import { getAgentOptions, type AgentOptions } from "./getAgentOptions.js";
import patchedFetch from "./node-fetch-patch.js";
import { getProxy, shouldBypassProxy } from "./util.js";

// follow-redirects は CommonJS のため、名前付き import では実行時に取得できない。
// default import から http / https を取り出す (@types の型がそのまま使える)。
const { http, https } = followRedirects;

interface HeadersLike {
  forEach: (callback: (value: string, key: string) => void) => void;
}

// ログ用に body を文字列化する。文字列でない body (FormData やストリーム等) は
// 中身を出さず、型名だけを示す ("[object Object]" を出さないため)。
function formatBodyForLog(body: BodyInit): string {
  if (typeof body === "string") {
    return body;
  }
  if (body instanceof URLSearchParams) {
    return body.toString();
  }
  return `[${body.constructor.name}]`;
}

function logRequest(
  method: string,
  url: URL,
  headers: Record<string, string>,
  body: BodyInit | null | undefined,
  proxy?: string,
  shouldBypass?: boolean,
) {
  console.log("=== FETCH REQUEST ===");
  console.log(`Method: ${method}`);
  console.log(`URL: ${url.toString()}`);

  // Log headers in curl format
  console.log("Headers:");
  for (const [key, value] of Object.entries(headers)) {
    console.log(`  -H '${key}: ${value}'`);
  }

  // Log proxy information
  if (proxy !== undefined && proxy !== "" && shouldBypass !== true) {
    console.log(`Proxy: ${proxy}`);
  }

  // Log body
  if (body !== null && body !== undefined && body !== "") {
    console.log(`Body: ${formatBodyForLog(body)}`);
  }

  // Generate equivalent curl command
  let curlCommand = `curl -X ${method}`;
  for (const [key, value] of Object.entries(headers)) {
    curlCommand += ` -H '${key}: ${value}'`;
  }
  if (body !== null && body !== undefined && body !== "") {
    curlCommand += ` -d '${formatBodyForLog(body)}'`;
  }
  if (proxy !== undefined && proxy !== "" && shouldBypass !== true) {
    curlCommand += ` --proxy '${proxy}'`;
  }
  curlCommand += ` '${url.toString()}'`;
  console.log(`Equivalent curl: ${curlCommand}`);
  console.log("=====================");
}

function logResponse(resp: Response) {
  console.log("=== FETCH RESPONSE ===");
  console.log(`Status: ${resp.status} ${resp.statusText}`);
  console.log("Response Headers:");
  resp.headers.forEach((value, key) => {
    console.log(`  ${key}: ${value}`);
  });

  // TODO: For streamed responses, this caused the response to be consumed and the connection would just hang open
  // Clone response to read body without consuming it
  // const respClone = resp.clone();
  // try {
  //   const responseText = await respClone.text();
  //   console.log(`Response Body: ${responseText}`);
  // } catch (e) {
  //   console.log("Could not read response body:", e);
  // }
  console.log("======================");
}

function logError(error: unknown) {
  console.log("=== FETCH ERROR ===");
  console.log(`Error: ${String(error)}`);
  console.log("===================");
}

/** IPv6 アドレスを 8 グループの数値列へ正規化する (表記ゆれ吸収用) */
function normalizeIpv6(address: string): string | undefined {
  const zoneIndex = address.indexOf("%");
  const addr = zoneIndex === -1 ? address : address.slice(0, zoneIndex);
  const halves = addr.split("::");
  if (halves.length > 2) {
    return undefined;
  }
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const groups =
    halves.length === 2
      ? [
          ...head,
          ...Array<string>(8 - head.length - tail.length).fill("0"),
          ...tail,
        ]
      : head;
  if (groups.length !== 8) {
    return undefined;
  }
  const parsed = groups.map((g) => Number.parseInt(g || "0", 16));
  if (parsed.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) {
    return undefined;
  }
  return parsed.join(":");
}

/**
 * 接続先ホスト名に対する証明書のホスト名検証。
 * tls.checkServerIdentity は環境 (Electron 同梱 Node 等) によって
 * IPv6 の SAN 表記ゆれ (大文字・圧縮形) を吸収できず、一致している
 * のに ERR_TLS_CERT_ALTNAME_INVALID になることがあるため、IP 接続先
 * では SAN の IP 一覧と正規化して比較し直す。
 */
export function checkServerIdentityForHost(
  hostname: string,
  cert: tls.PeerCertificate,
): Error | undefined {
  const host = hostname.replace(/^\[|\]$/g, "");
  const result = tls.checkServerIdentity(host, cert);
  if (
    !result ||
    !net.isIP(host) ||
    cert.subjectaltname === undefined ||
    cert.subjectaltname === ""
  ) {
    return result;
  }
  const normalizedHost = net.isIPv6(host)
    ? normalizeIpv6(host)
    : host.toLowerCase();
  for (const entry of cert.subjectaltname.split(", ")) {
    if (!entry.startsWith("IP Address:")) {
      continue;
    }
    const sanIp = entry.slice("IP Address:".length);
    const normalizedSan = net.isIPv6(sanIp)
      ? normalizeIpv6(sanIp)
      : sanIp.toLowerCase();
    if (
      normalizedSan !== undefined &&
      normalizedSan !== "" &&
      normalizedSan === normalizedHost
    ) {
      return undefined;
    }
  }
  return result;
}

export function createFetchAgent(
  url: URL,
  agentOptions: AgentOptions,
  proxy: string | undefined,
  shouldBypass: boolean,
) {
  const protocol = url.protocol === "https:" ? https : http;
  const agent =
    proxy !== undefined && proxy !== "" && !shouldBypass
      ? protocol === https
        ? new HttpsProxyAgent(proxy, agentOptions)
        : new HttpProxyAgent(proxy, agentOptions)
      : new protocol.Agent(agentOptions);

  if (agent instanceof HttpsProxyAgent) {
    // HttpsProxyAgent のコンストラクタ引数はプロキシサーバーへの
    // 接続オプションとして使われ、this.options は { path: undefined }
    // で上書きされる。接続先への TLS アップグレードでは
    // agent-base が this.options をリクエストオプションへマージした
    // ものが tls.connect に渡るため、ca / rejectUnauthorized /
    // クライアント証明書をここへ入れ直さないと、プロキシ経由の
    // ときだけ caBundlePath も NODE_EXTRA_CA_CERTS 由来の追加 CA も
    // 接続先の検証に効かず、自己署名 CA の接続先で
    // 「unable to verify the first certificate」になる。
    // あわせてホスト名検証の対象も明示する。プロキシ経由の TLS
    // アップグレードでは host が除かれて tls.connect に渡るため、
    // そのままだと検証対象が空になり、CA が合っていても
    // ERR_TLS_CERT_ALTNAME_INVALID で失敗する。servername に
    // IP リテラルを入れると SNI として送られて接続先に切られる
    // ことがあるため、checkServerIdentity で接続先ホスト名に
    // 対して検証する形にする。
    agent.options = {
      path: undefined,
      ...agentOptions,
      checkServerIdentity: (_host: string, cert: tls.PeerCertificate) =>
        checkServerIdentityForHost(url.hostname, cert),
    };
  } else if (protocol === https) {
    // 直接接続でも IPv6 SAN の表記ゆれを吸収する (checkServerIdentityForHost 参照)
    (agent as HttpsAgent).options = {
      path: undefined,
      ...agentOptions,
      checkServerIdentity: (_host: string, cert: tls.PeerCertificate) =>
        checkServerIdentityForHost(url.hostname, cert),
    };
  }

  return agent;
}

// Handle different header formats.
// node-fetch の HeadersInit (Headers / [key, value][] / plain object) に加え、
// OpenAI v5 の HeadersList のような forEach を持つオブジェクトも受け付ける。
function resolveHeaders(
  initHeaders: RequestInit["headers"],
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (initHeaders) {
    const headersSource: unknown = initHeaders;

    if (Array.isArray(headersSource)) {
      // This is an array of [key, value] tuples.
      // 配列も forEach を持つため、Headers-like 判定より先に見る。
      for (const [key, value] of headersSource as [string, string][]) {
        headers[key] = value;
      }
    } else if (
      ((typeof headersSource === "object" && headersSource !== null) ||
        typeof headersSource === "function") &&
      typeof (headersSource as HeadersLike).forEach === "function"
    ) {
      // Check if it's a Headers-like object (OpenAI v5 HeadersList, standard Headers)
      // Use forEach method which works reliably on Headers objects
      (headersSource as HeadersLike).forEach((value, key) => {
        headers[key] = value;
      });
    } else if (typeof headersSource === "object" && headersSource !== null) {
      // This is a plain object
      for (const [key, value] of Object.entries(
        headersSource as Record<string, string>,
      )) {
        headers[key] = value;
      }
    }
  }
  return headers;
}

// node-fetch-patch.js は型なし (JSDoc の any) のため、その戻り値は
// unknown で受けて Response の形をしているか検証する。公開型の
// patchedFetch 自体を node-fetch 型へ変えると、利用側
// (openai-adapters) の DOM 型 Request/Response との受け渡しが
// 型エラーになるため、検証はこの呼び出し側に閉じる。
function isResponseLike(value: unknown): value is Response {
  return (
    typeof value === "object" &&
    value !== null &&
    "ok" in value &&
    typeof value.ok === "boolean" &&
    "status" in value &&
    typeof value.status === "number" &&
    "headers" in value &&
    typeof value.headers === "object" &&
    value.headers !== null &&
    "get" in value.headers &&
    typeof value.headers.get === "function"
  );
}

export async function fetchwithRequestOptions(
  url_: URL | string,
  init?: RequestInit,
  requestOptions?: RequestOptions,
): Promise<Response> {
  const url = typeof url_ === "string" ? new URL(url_) : url_;
  if (url.host === "localhost") {
    url.host = "127.0.0.1";
  }

  const agentOptions = await getAgentOptions(requestOptions);

  // Get proxy from options or environment variables
  const proxy = getProxy(url.protocol, requestOptions);

  // Check if should bypass proxy based on requestOptions or NO_PROXY env var
  const shouldBypass = shouldBypassProxy(url.hostname, requestOptions);

  const agent = createFetchAgent(url, agentOptions, proxy, shouldBypass);

  const headers: Record<string, string> = {
    ...resolveHeaders(init?.headers),
    ...requestOptions?.headers,
  };

  // Replace localhost with 127.0.0.1
  if (url.hostname === "localhost") {
    url.hostname = "127.0.0.1";
  }

  // add extra body properties if provided
  let updatedBody: string | undefined = undefined;
  try {
    if (requestOptions?.extraBodyProperties && typeof init?.body === "string") {
      const parsedBody: unknown = JSON.parse(init.body);
      // 従来の `{ ...parsedBody }` と同じ展開になるよう、object と
      // string (添字展開) 以外の JSON 値 (数値・真偽値・null) は
      // 空 object として扱う。
      const baseBody: Record<string, unknown> =
        (typeof parsedBody === "object" && parsedBody !== null) ||
        typeof parsedBody === "string"
          ? Object.fromEntries(Object.entries(parsedBody))
          : {};
      updatedBody = JSON.stringify({
        ...baseBody,
        ...requestOptions.extraBodyProperties,
      });
    }
  } catch (e) {
    console.log("Unable to parse HTTP request body: ", e);
  }

  const finalBody = updatedBody ?? init?.body;
  const method =
    init?.method !== undefined && init.method !== "" ? init.method : "GET";

  // Verbose logging for debugging - log request details
  if (
    process.env.VERBOSE_FETCH !== undefined &&
    process.env.VERBOSE_FETCH !== ""
  ) {
    logRequest(method, url, headers, finalBody, proxy, shouldBypass);
  }

  // fetch the request with the provided options
  try {
    const respUnknown = (await patchedFetch(url, {
      ...init,
      body: finalBody,
      headers,
      agent,
    })) as unknown;
    if (!isResponseLike(respUnknown)) {
      throw new Error("fetch が Response 以外の値を返しました");
    }
    const resp = respUnknown;

    // Verbose logging for debugging - log response details
    if (
      process.env.VERBOSE_FETCH !== undefined &&
      process.env.VERBOSE_FETCH !== ""
    ) {
      logResponse(resp);
    }

    if (!resp.ok) {
      const requestId = resp.headers.get("x-request-id");
      if (requestId !== null && requestId !== "") {
        console.log(`Request ID: ${requestId}, Status: ${resp.status}`);
      }
    }

    return resp;
  } catch (error) {
    // Verbose logging for errors
    if (
      process.env.VERBOSE_FETCH !== undefined &&
      process.env.VERBOSE_FETCH !== ""
    ) {
      logError(error);
    }

    if (error instanceof Error && error.name === "AbortError") {
      // Return a Response object that streamResponse etc can handle
      return new Response(null, {
        status: 499, // Client Closed Request
        statusText: "Client Closed Request",
      });
    }
    throw error;
  }
}
