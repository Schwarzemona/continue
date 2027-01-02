// File name: getSecureID.ts
// © 2026 Schwarzemona All rights reserved.
import { v4 as uuidv4 } from "uuid";

// 呼び出し可能 + 静的プロパティ uuid を持つ関数オブジェクト（namespace / any を使わない）
export interface GetSecureID {
  (): string;
  uuid?: string;
}

// Utility function to get or generate UUID for LLM prompts
export const getSecureID: GetSecureID = Object.assign(
  () => {
    if (getSecureID.uuid === undefined || getSecureID.uuid === "") {
      getSecureID.uuid = uuidv4();
    }
    return `<!-- SID: ${getSecureID.uuid} -->`;
  },
  { uuid: undefined as string | undefined },
);
