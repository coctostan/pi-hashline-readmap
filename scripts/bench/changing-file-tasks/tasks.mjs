/**
 * Tasks whose file changes midway, for the four-setup A/B (hashline-worth (Hashline is tested against
 * bash and plain Pi)): an edit, a command that rewrites the edited file, then an edit that needs what the
 * command wrote. Each is data: a prompt, and a folder of its id that holds `start/`, the workspace, and
 * `expected/`, the file as it must end. changingFileTask in tool-ab.mjs builds the workspace and compares.
 */

const STEPS = "Do these steps in order, since each needs the one before it:";
const EVERY_PROMPT = "Change nothing else.";

const tasks = [
	{
		id: "format-regions",
		steps: [
			"In `config/regions.mjs`, change the `timeoutMs` of `eu-west` from 3000 to 4500.",
			"Run `node scripts/format.mjs config/regions.mjs`, which formats that file in place.",
			"In the formatted file, add the comment `// drained until May` at the end of the `\"euw1-az-c\",` line in the `zones` of `eu-west`, one space after the comma.",
		],
	},
	{
		id: "release-changelog",
		steps: [
			"In `CHANGELOG.md`, add the entry ``- `stats` prints dates as dates. (#413)`` under `### Fixed` of the `## Unreleased` section, on the line right below the last entry there.",
			"Run `node scripts/release.mjs 2.4.0 2026-03-02`, which turns that section into the 2.4.0 release and starts a new, empty `## Unreleased` section above it.",
			"Add the entry ``- `join` keeps the column order of the first file. (#415)`` as the only entry under `### Fixed` of the new `## Unreleased` section, with one blank line before it and one after, as in the other sections.",
		],
	},
	{
		id: "migrate-queues",
		steps: [
			"In `config/queues.json`, raise the `retries` of the `invoices` queue from 3 to 5.",
			"Run `node scripts/migrate-queues.mjs`, which rewrites that file in the version 2 format.",
			"In the migrated file, set the `deadLetter` of the `webhooks` queue to `\"webhooks-failed\"`, and leave the file's formatting as the script wrote it.",
		],
	},
	{
		id: "number-errors",
		steps: [
			"In `src/errors.mjs`, add the line `{ code: null, name: \"LockTimeout\", message: \"Another process holds the lock.\" },` at the end of the `ERRORS` list, indented as the lines above it.",
			"Run `node scripts/number-errors.mjs`, which gives the new error its code and sorts `ERRORS` by name, in that file.",
			"Add the code `LockTimeout` was given at the end of the `RETRYABLE` list in the same file, on a line of its own like the others.",
		],
	},
];

export const CHANGING_FILE_TASKS = tasks.map(({ id, steps }) => ({
	id,
	prompt: [STEPS, steps.map((step, i) => `${i + 1}. ${step}`).join("\n"), EVERY_PROMPT].join("\n\n"),
}));
