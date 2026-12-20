// File name: getSecureID.ts
// © 2026 Schwarzemona All rights reserved.
import { v4 as uuidv4 } from "uuid";

let cachedUuid: string | undefined;

// Utility function to get or generate UUID for LLM prompts
export function getSecureID(): string {
  if (!cachedUuid) {
    cachedUuid = uuidv4();
  }
  return `<!-- SID: ${cachedUuid} -->`;
}
