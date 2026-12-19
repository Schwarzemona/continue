// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
export function findLastIndex<T = unknown>(
  arr: T[],
  criterion: (item: T) => boolean,
): number {
  let lastIndex = -1;

  for (let i = arr.length - 1; i >= 0; i--) {
    if (criterion(arr[i])) {
      lastIndex = i;
      break;
    }
  }
  return lastIndex;
}

export function findLast<T>(
  arr: T[],
  criterion: (item: T) => unknown,
): T | undefined {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (criterion(arr[i])) {
      return arr[i];
    }
  }
}
