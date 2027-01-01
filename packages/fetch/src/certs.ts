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
    } else {
      return decodeURIComponent(data);
    }
  } else {
    // Assume it's a file path
    return fs.readFileSync(input, "utf8");
  }
}

export class CertsCache {
  private static instance: CertsCache;
  private _fixedCa: string[] = [];
  private _initialized: boolean = false;
  private readonly _customCerts: Map<string, string> = new Map();

  private constructor() {}

  public static getInstance(): CertsCache {
    if (!CertsCache.instance) {
      CertsCache.instance = new CertsCache();
    }
    return CertsCache.instance;
  }

  get fixedCa(): string[] {
    if (this._initialized) {
      return this._fixedCa;
    }

    const globalCerts: string[] = [];
    if (process.env.IS_BINARY) {
      if (Array.isArray(globalAgent.options.ca)) {
        globalCerts.push(
          ...globalAgent.options.ca.map((cert) => cert.toString()),
        );
      } else if (typeof globalAgent.options.ca !== "undefined") {
        globalCerts.push(globalAgent.options.ca.toString());
      }
    }

    const extraCerts: string[] = [];
    if (process.env.NODE_EXTRA_CA_CERTS) {
      try {
        const content = fs.readFileSync(
          process.env.NODE_EXTRA_CA_CERTS,
          "utf8",
        );
        extraCerts.push(content);
      } catch (error) {
        if (process.env.VERBOSE_FETCH) {
          console.error(
            `Error reading NODE_EXTRA_CA_CERTS file: ${process.env.NODE_EXTRA_CA_CERTS}`,
            error,
          );
        }
      }
    }

    this._fixedCa = Array.from(
      new Set([...tls.rootCertificates, ...globalCerts, ...extraCerts]),
    );
    this._initialized = true;
    return this._fixedCa;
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
          if (certContent) {
            certs.push(certContent);
          } else if (process.env.VERBOSE_FETCH) {
            console.warn(`Empty certificate found at ${path}`);
          }
        } catch (error) {
          if (process.env.VERBOSE_FETCH) {
            console.error(
              `Error loading custom certificate from ${path}:`,
              error,
            );
          }
        }
      }),
    );
    return certs;
  }

  async getCa(caBundlePath: undefined | string | string[]): Promise<string[]> {
    if (!caBundlePath) {
      return this.fixedCa;
    }

    const customCerts = await this.getAllCachedCustomCerts(caBundlePath);
    return [...this.fixedCa, ...customCerts];
  }

  // 同期処理だが、呼び出し側の型契約 (Promise) を保つため Promise.resolve で包む。
  clear(): Promise<void> {
    this._customCerts.clear();
    this._initialized = false;
    this._fixedCa = [];
    return Promise.resolve();
  }
}
