export interface StartPiOptions {
  cwd: string; model: string; thinking: string; extensions: string[];
  /** A Pi CLI script, run with this Node; the global `pi` when absent. */
  cli?: string;
  excludeTools?: string[];
  /** `--tools` entries, such as `+ls` to add a deferred tool to the defaults. */
  tools?: string[];
  /** Set over this process's environment. */
  env?: Record<string, string>;
}
export interface RunPiOptions extends StartPiOptions { prompt: string; timeoutMs: number }
export interface RunPiResult { code: number | null; stdout: string; stderr: string; timedOut: boolean; durationMs: number }
export interface EventSummary {
  toolCalls: Record<string, number>;
  toolErrors: number;
  turns: number;
  tokens: number;
  /** Input, cache-read and cache-write tokens of every assistant message. */
  inputTokens: number;
  /** Those of the first message that reports any: the first request's, or, when that failed, its retry's, which sends the same prompt; null when none does. */
  promptTokens: number | null;
  cost: number;
  models: string[];
  errors: string[];
}
export function runPi(options: RunPiOptions): Promise<RunPiResult>;
export interface OpenPi {
  /** One prompt's answer: its own events, and code 0, or, when Pi ended or started no work, its exit code or null. `stopMs`: how long an abort may take before Pi is killed. */
  ask(prompt: string, timeoutMs: number, stopMs?: number): Promise<RunPiResult>;
  /** Whether Pi is gone, so that no later prompt can be answered. */
  ended(): boolean;
  close(): Promise<void>;
}
/** Keep one Pi open, so prompt after prompt goes to the same session. */
export function startPi(options: StartPiOptions): OpenPi;
export function summarizeEvents(stdout: string): EventSummary;
export function pool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void>;
