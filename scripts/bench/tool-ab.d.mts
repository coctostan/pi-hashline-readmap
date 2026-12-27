import type { ChangingFileTask } from "./changing-file-tasks/tasks.mjs";
import type { StaleEdit } from "./confusion.mjs";
import type { EventSummary } from "./lib.mjs";
import type { LocateTask } from "./locate-tasks/tasks.mjs";
import type { LongSession, RealFixTask } from "./real-fix-tasks/tasks.mjs";

/** `builtins`: Pi's own extensions to load; `tools`: `--tools` entries added to the defaults; `env`: set over the harness's, PI_HASHLINE_BUILTIN emptied unless named. */
export interface Arm { name: string; extension: boolean; builtins: string[]; exclude: string[]; tools: string[]; env: Record<string, string> }
export const ARMS: Arm[];

export type TaskSet = "locate" | "real-fix" | "long-session" | "changing-file" | "edit";
export interface AbTask {
  set: TaskSet;
  id: string;
  prompt: string;
  prepare(dir: string): void | Promise<void>;
  /** The task's failures for a workspace; empty means it passes. */
  verify(dir: string, timeoutMs: number): Promise<string[]>;
}
export function locateTask(task: LocateTask): AbTask;
/** `modules`: the node_modules to copy into the workspace, by default this checkout's. */
export function realFixTask(task: RealFixTask, modules?: string): AbTask;
/** Eight fixes for one Pi process; from the second on, `prepare` moves the workspace on from the fix before. */
export function longSessionTask(session: LongSession, modules?: string): { set: TaskSet; id: string; fixes: AbTask[] };
export function changingFileTask(task: ChangingFileTask): AbTask;
/** A hash of a checkout's uncommitted changes under `paths`, by default what an extension arm loads or scores with; null when none. */
export function treeChanges(repo: string, paths?: string[]): string | null;
/** The selected host, run from outside `repo`: one inside is replaced by its version installed under `cacheDir`. */
export function benchHost(
  selected: { host: string; version: string },
  repo: string,
  options?: { cacheDir?: string; install?: (version: string, prefix: string) => void },
): { host: string; version: string; cli: string };
/** The tree of everything in `repo` that git tracks or would add, outside `exclude`. */
export function checkoutTree(repo: string, exclude?: string[]): string;
/** A worker recording each result of a job, and returning their cost; on a job after which the checkout's tree changed it fails them all and throws. */
export function guardedWorker<J, R extends { cost: number; pass: boolean; failure: string | null }>(
  run: (job: J) => Promise<R[]>,
  record: (result: R) => void,
  checkout: { repo: string; exclude: string[] },
): (job: J) => Promise<{ cost: number }>;

export interface Job<T> { task: T; model: string; attempt: number; arm: Arm }
export function planJobs<T>(plan: { tasks: T[]; arms: Arm[]; models: string[]; repeat: number }): Job<T>[];

export function runJobs<T>(
  jobs: T[],
  options: { concurrency: number; maxCost: number; spent: number; maxRunCost: number | null },
  worker: (job: T) => Promise<{ cost: number }>,
): Promise<{ spent: number; skipped: number }>;

export type EditFailure = "anchor" | "text" | "arguments" | "other";
export interface Confusion {
  errors: number;
  rejected: number;
  redundant: number;
  wrongTool: number;
  callsBeforeTouch: number | null;
  /** Calls of the `edit` tool, Pi's or Hashline's, and those refused, by why. */
  edits: number;
  editFailures: Record<EditFailure, number>;
  /** Edit calls over those that landed; null when none landed. */
  callsPerLandedEdit: number | null;
  /** Per file an edit names, the reads of it before its first edit, averaged; null without an edit. */
  readsBeforeEdit: number | null;
}
export interface RunScore extends EventSummary { confusion: Confusion }
export function scoreRun(stdout: string): RunScore;
/** The arguments, cut to the text around the name, of the first tool call that names `repo`, by default this checkout, or its GitHub repository; else null. */
export function answerCall(stdout: string, paths?: { repo: string; home: string }): string | null;

export interface RunResult extends RunScore {
  set: TaskSet;
  /** In a long session, the fix; `session` then names the session, `place` the fix's place in it, from 1, and `staleEdits` its edits on a view a move had outdated. */
  task: string;
  session?: string;
  place?: number;
  staleEdits?: StaleEdit[];
  arm: string;
  model: string;
  attempt: number;
  pass: boolean;
  failure: string | null;
  diffs: string[];
  durationMs: number;
}
export interface Metric { mean: number | null; spread: number | null }
export interface SummaryRow {
  set: TaskSet;
  model: string;
  arm: string;
  runs: number;
  repeats: number;
  passed: number;
  totalCost: number;
  metrics: Record<"pass" | "inputTokens" | "outputTokens" | "cost" | "wallTime" | "toolCalls" | "errors" | "rejected" | "redundant" | "wrongTool" | "callsBeforeTouch" | "edits" | EditFailure | "callsPerLandedEdit" | "readsBeforeEdit" | "promptTokens" | "reads" | "refused" | "staleEdits" | "staleRefused" | "staleNamed", Metric>;
}
export function summarizeRuns(results: RunResult[]): SummaryRow[];
export function formatSummary(summary: {
  rows: SummaryRow[];
  results: RunResult[];
  /** startedAt: run.json's ISO timestamp; the summary prints its UTC day. */
  meta: { models: string[]; arms: string[]; repeat: number; hostVersion: string; spent: number; maxCost: number; skipped: number; startedAt: string };
}): string;
