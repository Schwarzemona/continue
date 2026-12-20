// File name: getSecureID.ts
// © 2026 Schwarzemona All rights reserved.
import { v4 as uuidv4 } from "uuid";

// Utility function to get or generate UUID for LLM prompts
export function getSecureID(): string {
  if (!getSecureID.uuid) {
    getSecureID.uuid = uuidv4();
  }
  return `<!-- SID: ${getSecureID.uuid} -->`;
}

// 静的プロパティを declaration merging で型宣言（any を使わない）
export namespace getSecureID {
  export let uuid: string | undefined;
}
