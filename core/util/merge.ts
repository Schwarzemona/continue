// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigMergeType } from "../index.js";

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function mergeJson<T extends object>(
  first: T,
  second: object,
  mergeBehavior?: ConfigMergeType,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mergeKeys?: Record<string, (a: any, b: any) => boolean>,
): T {
  // JSON 経由の深いコピーのため、境界で JsonObject として受け直す。
  const copyOfFirst = JSON.parse(JSON.stringify(first)) as JsonObject;
  const secondObject = second as JsonObject;

  try {
    for (const key in secondObject) {
      const secondValue: unknown = secondObject[key];

      if (!(key in copyOfFirst) || mergeBehavior === "overwrite") {
        // New value
        copyOfFirst[key] = secondValue;
        continue;
      }

      const firstValue: unknown = copyOfFirst[key];
      if (Array.isArray(secondValue) && Array.isArray(firstValue)) {
        // Array（Array.isArray は unknown を any[] へ絞るため unknown[] で受け直す）
        const secondArray: unknown[] = secondValue;
        const firstArray: unknown[] = firstValue;
        const mergeKey = mergeKeys?.[key];
        if (mergeKey) {
          // Merge keys are used to determine whether an item form the second object should override one from the first
          const keptFromFirst: unknown[] = [];
          firstArray.forEach((item: unknown) => {
            if (!secondArray.some((item2: unknown) => mergeKey(item, item2))) {
              keptFromFirst.push(item);
            }
          });
          copyOfFirst[key] = [...keptFromFirst, ...secondArray];
        } else {
          copyOfFirst[key] = [...firstArray, ...secondArray];
        }
      } else if (isJsonObject(secondValue) && isJsonObject(firstValue)) {
        // Object
        copyOfFirst[key] = mergeJson(firstValue, secondValue, mergeBehavior);
      } else if (secondValue === null && isJsonObject(firstValue)) {
        // 従来は mergeJson(first, null) が first のコピーを返していたため、
        // null でオブジェクトを潰さず first を残す。
        continue;
      } else {
        // Other (boolean, number, string)
        copyOfFirst[key] = secondValue;
      }
    }
    return copyOfFirst as T;
  } catch (e) {
    console.error("Error merging JSON", e, copyOfFirst, second);
    return {
      ...copyOfFirst,
      ...secondObject,
    } as T;
  }
}

export default mergeJson;
