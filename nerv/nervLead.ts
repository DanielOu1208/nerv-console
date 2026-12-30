import { NERV_CONSOLE } from "./console";

interface HastNode {
  readonly type: string;
  readonly tagName?: string;
  readonly value?: string;
  readonly children?: ReadonlyArray<HastNode>;
}

const textOf = (node: HastNode): string => node.value ?? node.children?.map(textOf).join("") ?? "";

/**
 * Agents write section titles as a bold line, and bullets as a bold name before the text.
 * CSS cannot tell either from bold inside a sentence, because it does not see text nodes.
 */
export function nervLead(node: HastNode | undefined): "title" | "label" | undefined {
  if (!NERV_CONSOLE) return undefined;
  const children = node?.children?.filter((child) => textOf(child).trim() !== "") ?? [];
  const [first] = children;
  if (first?.tagName !== "strong") return undefined;
  const { length } = textOf(first);
  if (children.length === 1) return length <= 70 ? "title" : undefined;
  return length <= 40 ? "label" : undefined;
}
