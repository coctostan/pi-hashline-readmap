export interface ChangingFileTask {
  /** Also the name of the folder beside this file that holds the task's `start/` and `expected/` trees. */
  id: string;
  prompt: string;
}
export const CHANGING_FILE_TASKS: ChangingFileTask[];
