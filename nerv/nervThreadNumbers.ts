import { create } from "zustand";

interface NervThreadNumbersState {
  /** Sidebar position of each listed thread, starting at 1, so ⌘1-9 match what the row shows. */
  readonly numbers: ReadonlyMap<string, number>;
  readonly publish: (orderedRowKeys: ReadonlyArray<string>) => void;
}

export const useNervThreadNumbers = create<NervThreadNumbersState>()((set, get) => ({
  numbers: new Map(),
  publish: (orderedRowKeys) => {
    const current = [...get().numbers.keys()];
    if (
      current.length === orderedRowKeys.length &&
      current.every((key, index) => key === orderedRowKeys[index])
    ) {
      return;
    }
    set({ numbers: new Map(orderedRowKeys.map((key, index) => [key, index + 1])) });
  },
}));

export function formatThreadNumber(value: number | undefined, width = 2): string {
  return value === undefined ? "-".repeat(width) : String(value).padStart(width, "0");
}
