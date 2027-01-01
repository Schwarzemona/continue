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
  if (proxy && !shouldBypass) {
    console.log(`Proxy: ${proxy}`);
  }

  // Log body
  if (body) {
    console.log(`Body: ${formatBodyForLog(body)}`);
  }

  // Generate equivalent curl command
  let curlCommand = `curl -X ${method}`;
  for (const [key, value] of Object.entries(headers)) {
    curlCommand += ` -H '${key}: ${value}'`;
  }
  if (body) {
    curlCommand += ` -d '${formatBodyForLog(body)}'`;
  }
  if (proxy && !shouldBypass) {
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
      ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail]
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
  if (!result || !net.isIP(host) || !cert.subjectaltname) {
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
    if (normalizedSan && normalizedSan === normalizedHost) {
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
    proxy && !shouldBypass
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

  let headers: Record<string, string> = {};

  // Handle different header formats.
  // node-fetch の HeadersInit (Headers / [key, value][] / plain object) に加え、
  // OpenAI v5 の HeadersList のような forEach を持つオブジェクトも受け付ける。
  if (init?.headers) {
    const headersSource: unknown = init.headers;

    if (Array.isArray(headersSource)) {
      // This is an array of [key, value] tuples.
      // 配列も forEach を持つため、Headers-like 判定より先に見る。
      for (const [key, value] of headersSource as [string, string][]) {
        headers[key] = value;
      }
    } else if (
      headersSource &&
      typeof (headersSource as HeadersLike).forEach === "function"
    ) {
      // Check if it's a Headers-like object (OpenAI v5 HeadersList, standard Headers)
      // Use forEach method which works reliably on Headers objects
      (headersSource as HeadersLike).forEach((value, key) => {
        headers[key] = value;
      });
    } else if (headersSource && typeof headersSource === "object") {
      // This is a plain object
      for (const [key, value] of Object.entries(
        headersSource as Record<string, string>,
      )) {
        headers[key] = value;
      }
    }
  }

  headers = {
    ...headers,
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
      const parsedBody = JSON.parse(init.body);
      updatedBody = JSON.stringify({
        ...parsedBody,
        ...requestOptions.extraBodyProperties,
      });
    }
  } catch (e) {
    console.log("Unable to parse HTTP request body: ", e);
  }

  const finalBody = updatedBody ?? init?.body;
  const method = init?.method || "GET";

  // Verbose logging for debugging - log request details
  if (process.env.VERBOSE_FETCH) {
    logRequest(method, url, headers, finalBody, proxy, shouldBypass);
  }

  // fetch the request with the provided options
  try {
    const resp = await patchedFetch(url, {
      ...init,
      body: finalBody,
      headers,
      agent,
    });

    // Verbose logging for debugging - log response details
    if (process.env.VERBOSE_FETCH) {
      logResponse(resp);
    }

    if (!resp.ok) {
      const requestId = resp.headers.get("x-request-id");
      if (requestId) {
        console.log(`Request ID: ${requestId}, Status: ${resp.status}`);
      }
    }

    return resp;
  } catch (error) {
    // Verbose logging for errors
    if (process.env.VERBOSE_FETCH) {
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
