export interface LocateTask {
  id: string;
  prompt: string;
  /** Apply the reference solution to an extracted snapshot. */
  solve(root: string): void;
  /** The checker's failures for a workspace; empty means it passes. */
  check(root: string): Promise<string[]>;
}
export const SNAPSHOT: string;
export const TASKS: LocateTask[];
/** Write the files of a commit, by default all of SNAPSHOT's, over what `dir` holds. */
export function extractSnapshot(dir: string, commit?: string, paths?: string[]): void;
