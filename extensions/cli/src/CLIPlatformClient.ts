// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as fs from "node:fs";
import * as path from "node:path";

import type {
  FQSN,
  PlatformClient,
  SecretResult,
} from "@continuedev/config-yaml";
import { SecretType } from "@continuedev/config-yaml";
import type { DefaultApiInterface } from "@continuedev/sdk/dist/api";
import * as dotenv from "dotenv";

import { env } from "./env.js";

export class CLIPlatformClient implements PlatformClient {
  constructor(
    private readonly orgScopeId: string | null,
    private readonly apiClient: DefaultApiInterface,
  ) {}

  private findSecretInEnvFile(
    filePath: string,
    secretName: string,
  ): string | undefined {
    try {
      if (!fs.existsSync(filePath)) return undefined;

      const envContent = fs.readFileSync(filePath, "utf8");
      const parsedEnv = dotenv.parse(envContent);
      return parsedEnv[secretName];
    } catch (error) {
      console.warn(
        `Error reading .env file at ${filePath}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return undefined;
    }
  }

  private findSecretInProcessEnv(fqsn: FQSN): SecretResult | undefined {
    const secretValue = process.env[fqsn.secretName];
    if (secretValue !== undefined && secretValue !== "") {
      return {
        found: true,
        fqsn,
        value: secretValue,
        secretLocation: {
          secretName: fqsn.secretName,
          secretType: SecretType.LocalEnv,
        },
      };
    }
    return undefined;
  }

  private findSecretInLocalEnvFiles(fqsn: FQSN): SecretResult | undefined {
    // First check process.env (highest priority)
    const processEnvSecret = this.findSecretInProcessEnv(fqsn);
    if (processEnvSecret) {
      return processEnvSecret;
    }

    // Then check in priority order: ~/.continue/.env, <workspace>/.continue/.env, <workspace>/.env
    const workspaceDir = process.cwd();
    const envPaths = [
      path.join(env.continueHome, ".env"),
      path.join(workspaceDir, ".continue", ".env"),
      path.join(workspaceDir, ".env"),
    ];

    for (const envPath of envPaths) {
      const secretValue = this.findSecretInEnvFile(envPath, fqsn.secretName);
      if (secretValue !== undefined && secretValue !== "") {
        return {
          found: true,
          fqsn,
          value: secretValue,
          secretLocation: {
            secretName: fqsn.secretName,
            secretType: SecretType.LocalEnv,
          },
        };
      }
    }

    return undefined;
  }

  async resolveFQSNs(fqsns: FQSN[]): Promise<(SecretResult | undefined)[]> {
    if (fqsns.length === 0) {
      return [];
    }

    const results: (SecretResult | undefined)[] = Array.from(
      { length: fqsns.length },
      () => undefined,
    );

    // First, check local env files for secrets (highest priority for CLI)
    // This allows users to override any secret with a local environment variable
    for (let i = 0; i < fqsns.length; i++) {
      const secretFromEnv = this.findSecretInLocalEnvFiles(fqsns[i]);
      if (secretFromEnv?.found === true) {
        results[i] = secretFromEnv;
      }
    }

    // For secrets not found locally, try to resolve through the API
    const unresolvedIndices = results
      .map((r, i) => (r === undefined ? i : -1))
      .filter((i) => i !== -1);

    if (unresolvedIndices.length > 0) {
      try {
        const unresolvedFqsns = unresolvedIndices.map((i) => fqsns[i]);
        // SDK の戻り値型は (object | null)[] で SecretResult の形を保証しないため、
        // 境界で unknown として受け、found / fqsn / secretLocation を検証する
        const apiResults: unknown = await this.apiClient.syncSecrets({
          syncSecretsRequest: {
            fqsns: unresolvedFqsns,
            orgScopeId: this.orgScopeId,
          },
        });

        // Merge API results - keep all found results (with or without value)
        if (Array.isArray(apiResults)) {
          for (let j = 0; j < apiResults.length; j++) {
            const candidate: unknown = apiResults[j];
            if (
              typeof candidate === "object" &&
              candidate !== null &&
              "found" in candidate &&
              candidate.found === true &&
              "fqsn" in candidate &&
              typeof candidate.fqsn === "object" &&
              candidate.fqsn !== null &&
              "secretLocation" in candidate &&
              typeof candidate.secretLocation === "object" &&
              candidate.secretLocation !== null
            ) {
              results[unresolvedIndices[j]] = candidate as SecretResult;
            }
          }
        }
      } catch (error) {
        console.warn(
          `Error resolving FQSNs through API: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }

    return results;
  }
}
