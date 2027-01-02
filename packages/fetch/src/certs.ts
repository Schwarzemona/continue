// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { globalAgent } from "https";
import * as fs from "node:fs";
import tls from "node:tls";

/**
 * Extracts content from either a file path or data URI
 */
export function getCertificateContent(input: string): string {
  if (input.startsWith("data:")) {
    // Parse data URI: data:[<mediatype>][;base64],<data>
    const [header, data] = input.split(",");
    if (header.includes("base64")) {
      return Buffer.from(data, "base64").toString("utf8");
    }
    return decodeURIComponent(data);
  }
  // Assume it's a file path
  return fs.readFileSync(input, "utf8");
}

/**
 * https.globalAgent に積まれた証明書 (core の setupCa が OS の証明書
 * ストアから読み込んだもの等) を取り出す。
 * setupCa は初回 fetch より後に走ることもあるため、キャッシュせず
 * 呼び出しのたびに読む。
 */
function getGlobalAgentCerts(): string[] {
  const ca = globalAgent.options.ca;
  if (Array.isArray(ca)) {
    return ca.map((cert) => cert.toString());
  }
  if (typeof ca !== "undefined") {
    return [ca.toString()];
  }
  return [];
}

export class CertsCache {
  // 初回 getInstance() までは未初期化 (undefined) のため、型にも含める。
  private static instance: CertsCache | undefined;
  private _extraCerts: string[] = [];
  private _initialized: boolean = false;
  private readonly _customCerts = new Map<string, string>();
  private readonly _warnedPaths = new Set<string>();

  private constructor() {}

  public static getInstance(): CertsCache {
    CertsCache.instance ??= new CertsCache();
    return CertsCache.instance;
  }

  /**
   * 証明書ファイルが読めなかったことは、黙って握りつぶすと
   * 「unable to verify the first certificate」だけが残って原因が
   * 追えなくなる。パスごとに一度だけ警告する。
   */
  private warnOnce(path: string, message: string): void {
    if (this._warnedPaths.has(path)) {
      return;
    }
    this._warnedPaths.add(path);
    console.warn(message);
  }

  /** NODE_EXTRA_CA_CERTS の中身 (初回だけ読んでキャッシュする) */
  private get extraCerts(): string[] {
    if (this._initialized) {
      return this._extraCerts;
    }

    const extraCerts: string[] = [];
    const extraCaCertsPath = process.env.NODE_EXTRA_CA_CERTS;
    if (extraCaCertsPath !== undefined && extraCaCertsPath !== "") {
      try {
        const content = fs.readFileSync(extraCaCertsPath, "utf8");
        extraCerts.push(content);
      } catch (error) {
        this.warnOnce(
          extraCaCertsPath,
          `NODE_EXTRA_CA_CERTS の証明書ファイルを読めませんでした: ${extraCaCertsPath} (${error instanceof Error ? error.message : String(error)})`,
        );
      }
    }

    this._extraCerts = extraCerts;
    this._initialized = true;
    return this._extraCerts;
  }

  /**
   * 明示的に Agent へ渡す場合の信頼リスト全体
   * (Node 組み込みルート + globalAgent + NODE_EXTRA_CA_CERTS)。
   */
  get fixedCa(): string[] {
    return Array.from(
      new Set([
        ...tls.rootCertificates,
        ...getGlobalAgentCerts(),
        ...this.extraCerts,
      ]),
    );
  }

  // 同期処理だが、呼び出し側の型契約 (Promise) を保つため Promise.resolve で包む。
  getCachedCustomCert(path: string): Promise<string | undefined> {
    if (this._customCerts.has(path)) {
      return Promise.resolve(this._customCerts.get(path));
    }
    const certContent = getCertificateContent(path);
    this._customCerts.set(path, certContent);
    return Promise.resolve(certContent);
  }

  async getAllCachedCustomCerts(
    caBundlePath: string[] | string,
  ): Promise<string[]> {
    const paths = Array.isArray(caBundlePath) ? caBundlePath : [caBundlePath];
    const certs: string[] = [];
    await Promise.all(
      paths.map(async (path) => {
        try {
          const certContent = await this.getCachedCustomCert(path);
          if (certContent !== undefined && certContent !== "") {
            certs.push(certContent);
          } else {
            this.warnOnce(path, `caBundlePath の証明書が空でした: ${path}`);
          }
        } catch (error) {
          this.warnOnce(
            path,
            `caBundlePath の証明書ファイルを読めませんでした: ${path} (${error instanceof Error ? error.message : String(error)})`,
          );
        }
      }),
    );
    return certs;
  }

  /**
   * Agent の `ca` オプションに渡す値。
   *
   * 追加の信頼アンカー (caBundlePath / NODE_EXTRA_CA_CERTS /
   * globalAgent に積まれた OS ストア証明書) が何も無いときは
   * undefined を返し、Node 既定の検証に任せる。明示的に
   * tls.rootCertificates だけを渡すと、Node 既定で効くはずの
   * NODE_EXTRA_CA_CERTS や --use-system-ca、win-ca の
   * createSecureContext パッチ (options.ca があると適用されない)
   * がすべて無効化され、自己署名 CA を OS ストアへ入れた接続先や
   * NODE_EXTRA_CA_CERTS を設定した接続先でも検証に失敗する。
   * 追加があるときだけ、組み込みルートへ追加分を足した
   * リストを明示的に渡す。
   */
  async getCa(
    caBundlePath: undefined | string | string[],
  ): Promise<string[] | undefined> {
    const customCerts =
      caBundlePath !== undefined && caBundlePath !== ""
        ? await this.getAllCachedCustomCerts(caBundlePath)
        : [];
    const additions = [
      ...getGlobalAgentCerts(),
      ...this.extraCerts,
      ...customCerts,
    ];
    if (additions.length === 0) {
      return undefined;
    }
    return Array.from(new Set([...tls.rootCertificates, ...additions]));
  }

  // 同期処理だが、呼び出し側の型契約 (Promise) を保つため Promise.resolve で包む。
  clear(): Promise<void> {
    this._customCerts.clear();
    this._warnedPaths.clear();
    this._initialized = false;
    this._extraCerts = [];
    return Promise.resolve();
  }
}
