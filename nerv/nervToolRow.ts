import type { WorkLogEntry } from "../session-logic";
import { NERV_CONSOLE } from "./console";
import { shortCommand } from "./nervSteps";

/** T3 Code writes tool rows as a sentence ("Read package.json"); the console splits it in columns. */
const VERBS: Record<string, string> = {
  reading: "Read",
  read: "Read",
  viewed: "Read",
  viewing: "Read",
  editing: "Edit",
  edited: "Edit",
  updating: "Edit",
  updated: "Edit",
  creating: "New",
  created: "New",
  wrote: "Write",
  writing: "Write",
  deleting: "Del",
  deleted: "Del",
  running: "Run",
  ran: "Run",
  searching: "Find",
  searched: "Find",
  finding: "Find",
  found: "Find",
  listing: "List",
  listed: "List",
  fetching: "Get",
  fetched: "Get",
  opening: "Open",
  opened: "Open",
  tasks: "Tasks",
  using: "Use",
  used: "Use",
  called: "Call",
  calling: "Call",
};

const TEST_COMMAND =
  /(^|\s)(vitest|jest|pytest|(vp|npm|pnpm|yarn|bun|cargo|go|swift|deno|make)( run)? test)\b/;

export const isTestCommand = (command: string) => TEST_COMMAND.test(command);

export function splitToolLabel(label: string): { verb: string; rest: string } | null {
  if (!NERV_CONSOLE) return null;
  const space = label.indexOf(" ");
  if (space <= 0) return null;
  const verb = VERBS[label.slice(0, space).toLowerCase()];
  if (verb === undefined) return null;
  const rest = label.slice(space + 1);
  return { verb: verb === "Run" && isTestCommand(rest) ? "Test" : verb, rest };
}

/** T3 Code names only the program of a running command ("Running sed"); the console shows it all. */
export function liveCommandLabel(entry: WorkLogEntry): string | null {
  const command = entry.command?.trim();
  if (!NERV_CONSOLE || !command) return null;
  return `${entry.toolLifecycleStatus === "inProgress" ? "Running" : "Ran"} ${shortCommand(command)}`;
}

export type NervToolState = "running" | "failed" | "done";

export function toolStateLabel(
  state: Exclude<NervToolState, "running">,
  output: string | undefined,
): string {
  const count = (pattern: RegExp) => output?.match(pattern)?.[1];
  if (state === "failed") {
    const failed = count(/\b(\d+) fail(?:ed|ures?)\b/);
    return failed === undefined ? "Failed" : `${failed} fail`;
  }
  const passed = count(/\bTests\s+(\d+) passed\b/) ?? count(/\b(\d+) pass(?:ed)?\b/);
  return passed === undefined ? "Done" : `${passed} pass`;
}
