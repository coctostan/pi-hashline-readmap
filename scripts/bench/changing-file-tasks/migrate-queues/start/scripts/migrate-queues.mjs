/** Move config/queues.json from version 1, an object of queues by name, to version 2, a list of them. */
import { readFileSync, writeFileSync } from "node:fs";

const PATH = "config/queues.json";
const config = JSON.parse(readFileSync(PATH, "utf8"));
if (config.version !== 1) throw new Error(`${PATH} is at version ${config.version}, not 1`);

const migrate = ({ concurrency, retries, delayMs }) => ({
  workers: concurrency,
  retry: { attempts: retries, backoffMs: delayMs },
  deadLetter: null,
});
const queues = Object.entries(config.queues).map(([name, queue]) => ({ name, ...migrate(queue) }));
writeFileSync(PATH, `${JSON.stringify({ version: 2, defaults: migrate(config.defaults), queues }, null, 2)}\n`);
console.log(`migrated ${PATH} to version 2`);
