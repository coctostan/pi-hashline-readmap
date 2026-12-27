export interface RealFixTask {
  id: string;
  /** The fix; its parent is the starting tree. */
  commit: string;
  /** The test files that judge an answer, as the fix left them. */
  tests: string[];
  prompt: string;
}
export const REAL_FIX_TASKS: RealFixTask[];
export interface LongSession {
  id: string;
  /** In the order they were made. */
  fixes: RealFixTask[];
}
export const LONG_SESSIONS: LongSession[];
