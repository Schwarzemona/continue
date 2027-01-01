// File name: fetch-agent.test.ts
// © 2026 Schwarzemona All rights reserved.
import { describe, expect, test } from "vitest";
import { createFetchAgent } from "./fetch.js";
import type { AgentOptions } from "./getAgentOptions.js";

const agentOptions: AgentOptions = {
  ca: ["custom-ca"],
  rejectUnauthorized: true,
  timeout: 1000,
  sessionTimeout: 1000,
  keepAlive: true,
};

describe("createFetchAgent", () => {
  test("プロキシ経由でも接続先TLS用のCAがagent.optionsに残る", () => {
    const agent = createFetchAgent(
      new URL("https://[2001:db8::1]/v1"),
      agentOptions,
      "http://proxy.example.com:8080",
      false,
    );
    const options = (agent as { options: unknown }).options as AgentOptions & {
      checkServerIdentity?: unknown;
    };
    expect(options.ca).toEqual(["custom-ca"]);
    expect(options.rejectUnauthorized).toBe(true);
    expect(typeof options.checkServerIdentity).toBe("function");
  });

  test("checkServerIdentityは角括弧を外したIPv6ホスト名で検証する", () => {
    const agent = createFetchAgent(
      new URL("https://[2001:db8::1]/v1"),
      agentOptions,
      "http://proxy.example.com:8080",
      false,
    );
    const check = (
      (agent as { options: unknown }).options as {
        checkServerIdentity: (
          host: string,
          cert: { subjectaltname: string },
        ) => Error | undefined;
      }
    ).checkServerIdentity;
    expect(
      check("", { subjectaltname: "IP Address:2001:DB8::1" }),
    ).toBeUndefined();
    expect(
      check("", { subjectaltname: "IP Address:2001:DB8:0:0:0:0:0:2" }),
    ).toBeInstanceOf(Error);
  });
});
