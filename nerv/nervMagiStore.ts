import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Whether the MAGI panel is folded to its strip. Remembered on this device. */
export const useNervMagiStore = create<{ folded: boolean; toggle: () => void }>()(
  persist(
    (set) => ({
      folded: false,
      toggle: () => set((state) => ({ folded: !state.folded })),
    }),
    { name: "t3code:nerv:magi", version: 1 },
  ),
);
