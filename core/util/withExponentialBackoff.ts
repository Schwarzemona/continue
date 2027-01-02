// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import { getErrorMessage } from "./errors.js";

export interface APIError extends Error {
  response?: Response;
}

export const RETRY_AFTER_HEADER = "Retry-After";

const withExponentialBackoff = async <T>(
  apiCall: () => Promise<T>,
  maxTries = 5,
  initialDelaySeconds = 1,
) => {
  for (let attempt = 0; attempt < maxTries; attempt++) {
    try {
      const result = await apiCall();
      return result;
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      const lowerMessage = errorMessage.toLowerCase();
      if (
        (error as APIError).response?.status === 429 ||
        /"code"\s*:\s*429/.test(errorMessage) ||
        lowerMessage.includes("overloaded") ||
        lowerMessage.includes("malformed json")
      ) {
        const retryAfter = (error as APIError).response?.headers.get(
          RETRY_AFTER_HEADER,
        );
        const delay =
          retryAfter !== null && retryAfter !== undefined && retryAfter !== ""
            ? parseInt(retryAfter, 10)
            : initialDelaySeconds * 2 ** attempt;
        console.log(
          `Hit rate limit. Retrying in ${delay} seconds (attempt ${
            attempt + 1
          })`,
        );
        await new Promise((resolve) => setTimeout(resolve, delay * 1000));
      } else {
        throw error; // Re-throw other errors
      }
    }
  }
  throw new Error(`${maxTries}回のリトライ後も API 呼び出しに失敗しました`);
};

export { withExponentialBackoff };
