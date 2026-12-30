import { formatThreadNumber, useNervThreadNumbers } from "./nervThreadNumbers";

export function NervRowNumber({ threadKey }: { readonly threadKey: string }) {
  const number = useNervThreadNumbers((state) => state.numbers.get(threadKey));
  return (
    <span aria-hidden className="nerv-row-number">
      {number === undefined ? "" : formatThreadNumber(number)}
    </span>
  );
}
