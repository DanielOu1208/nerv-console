/** Off in tests, which check the stock theme and layout the console replaces. */
export const NERV_CONSOLE: boolean = import.meta.env.MODE !== "test";

const operator = import.meta.env.VITE_NERV_OPERATOR?.trim();

/** The name on your own messages, set at build time in `apps/web/.env.local`. */
export const NERV_OPERATOR_STYLE: Readonly<Record<string, string>> = operator
  ? { "--nerv-operator": JSON.stringify(operator) }
  : {};
