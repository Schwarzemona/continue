// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { RequestOptions } from "@continuedev/config-types";
import { CertsCache, getCertificateContent } from "./certs.js";

/**
 * Node の https.Agent / プロキシエージェントへ渡すオプション。
 * https.AgentOptions のうち実際に設定する項目だけを具体化したもの。
 */
export interface AgentOptions {
  /**
   * 追加の信頼アンカーがあるときだけ明示リストを渡す。
   * undefined のときは Node 既定の検証 (NODE_EXTRA_CA_CERTS、
   * OS 証明書ストア連携等) に任せる。CertsCache.getCa 参照。
   */
  ca: string[] | undefined;
  rejectUnauthorized: boolean | undefined;
  timeout: number;
  sessionTimeout: number;
  keepAlive: boolean;
  cert?: string;
  key?: string;
  passphrase?: string;
}

/**
 * Prepares agent options based on request options and certificates
 */
export async function getAgentOptions(
  requestOptions?: RequestOptions,
): Promise<AgentOptions> {
  const TIMEOUT = 7200; // 7200 seconds = 2 hours
  const timeout = (requestOptions?.timeout ?? TIMEOUT) * 1000; // measured in ms

  const certsCache = CertsCache.getInstance();
  const ca = await certsCache.getCa(requestOptions?.caBundlePath);

  const agentOptions: AgentOptions = {
    ca,
    rejectUnauthorized: requestOptions?.verifySsl,
    timeout,
    sessionTimeout: timeout,
    keepAlive: true,
  };

  // Handle ClientCertificateOptions
  if (requestOptions?.clientCertificate) {
    const { cert, key, passphrase } = requestOptions.clientCertificate;

    agentOptions.cert = getCertificateContent(cert);
    agentOptions.key = getCertificateContent(key);

    if (passphrase !== undefined && passphrase !== "") {
      agentOptions.passphrase = passphrase;
    }
  }

  if (
    process.env.VERBOSE_FETCH !== undefined &&
    process.env.VERBOSE_FETCH !== ""
  ) {
    console.log(`Fetch agent options:`);
    console.log(
      `\tTotal CA certs: ${ca ? ca.length : "Node default (no explicit ca)"}`,
    );
    console.log(`\tGlobal/Root CA certs: ${certsCache.fixedCa.length}`);
    console.log(
      `\tCustom CA certs: ${ca ? ca.length - certsCache.fixedCa.length : 0}`,
    );
    console.log(
      `\tClient certificate: ${requestOptions?.clientCertificate ? "Yes" : "No"}`,
    );
    console.log(
      `\trejectUnauthorized/verifySsl: ${agentOptions.rejectUnauthorized ?? "not set (defaults to true)"}`,
    );
  }

  return agentOptions;
}
