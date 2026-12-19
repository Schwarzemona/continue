// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import type { ConfigMergeType } from "../index.js";

interface JsonObject {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export function mergeJson(
  first: JsonObject,
  second: JsonObject,
  mergeBehavior?: ConfigMergeType,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mergeKeys?: { [key: string]: (a: any, b: any) => boolean },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any {
  const copyOfFirst = JSON.parse(JSON.stringify(first));

  try {
    for (const key in second) {
      const secondValue = second[key];

      if (!(key in copyOfFirst) || mergeBehavior === "overwrite") {
        // New value
        copyOfFirst[key] = secondValue;
        continue;
      }

      const firstValue = copyOfFirst[key];
      if (Array.isArray(secondValue) && Array.isArray(firstValue)) {
        // Array
        if (mergeKeys?.[key]) {
          // Merge keys are used to determine whether an item form the second object should override one from the first
          const keptFromFirst: unknown[] = [];
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          firstValue.forEach((item: any) => {
            if (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              !secondValue.some((item2: any) => mergeKeys[key](item, item2))
            ) {
              keptFromFirst.push(item);
            }
          });
          copyOfFirst[key] = [...keptFromFirst, ...secondValue];
        } else {
          copyOfFirst[key] = [...firstValue, ...secondValue];
        }
      } else if (
        typeof secondValue === "object" &&
        typeof firstValue === "object"
      ) {
        // Object
        copyOfFirst[key] = mergeJson(firstValue, secondValue, mergeBehavior);
      } else {
        // Other (boolean, number, string)
        copyOfFirst[key] = secondValue;
      }
    }
    return copyOfFirst;
  } catch (e) {
    console.error("Error merging JSON", e, copyOfFirst, second);
    return {
      ...copyOfFirst,
      ...second,
    };
  }
}

export default mergeJson;
