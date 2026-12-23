import { lstatSync, statSync } from "node:fs";
import * as os from "os";
import { isAbsolute, relative, resolve as resolvePath, sep } from "path";
import { fileURLToPath } from "node:url";

/**
 * On Windows, a drive path as Git Bash, WSL or Cygwin writes it (`/c/`, `/mnt/c/`, `/cygdrive/c/`) in Windows' own form;
 * any other as written. Pi 1.11.0's `normalizeWindowsShellPath`, which it doesn't export.
 */
export function nativeDrivePath(filePath: string, platform: NodeJS.Platform = process.platform): string {
	if (platform !== "win32" || filePath.includes("\\")) return filePath;
	const match = /^\/(?:mnt\/|cygdrive\/)?([a-z])(?:\/(.*))?$/i.exec(filePath);
	return match ? `${match[1].toUpperCase()}:\\${(match[2] ?? "").replaceAll("/", "\\")}` : filePath;
}

/** `filePath` with a leading ~, a file:// URL or a shell's drive path on Windows expanded, otherwise as written. Throws on a malformed URL. */
export function expandPath(filePath: string): string {
	if (filePath === "~") return os.homedir();
	if (filePath.startsWith("~/") || (process.platform === "win32" && filePath.startsWith("~\\"))) return os.homedir() + filePath.slice(1);
	if (!filePath.startsWith("file://")) return nativeDrivePath(filePath);
	try {
		return fileURLToPath(filePath);
	} catch (cause) {
		throw new Error(`Invalid file URL ${filePath}: ${(cause as Error).message}`, { cause });
	}
}

// Resolve a path as written, as Pi's tools do: what write creates. findPath looks for an existing entry.
export function resolveToCwd(filePath: string, cwd: string): string {
	return resolvePath(cwd, expandPath(filePath));
}

const UNICODE_SPACES = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;

/** `name` and the spellings macOS gives names a model types otherwise: U+202F before AM/PM, NFD, a curly apostrophe. */
function variants(name: string): string[] {
	const decomposed = name.normalize("NFD");
	return [
		name,
		name.replace(/ (AM|PM)\./gi, "\u202F$1."),
		decomposed,
		name.replace(/'/g, "\u2019"),
		decomposed.replace(/'/g, "\u2019"),
	];
}

/** `name`'s variants, then those of `name` with plain spaces: as many for every name, repeats included. */
function forms(name: string): string[] {
	return [...variants(name), ...variants(name.replace(UNICODE_SPACES, " "))];
}

/** A file URL's spellings: each name of its decoded path varied alike, form by form, and encoded again. */
function urlForms(href: string): string[] {
	try {
		const url = new URL(href);
		const names = url.pathname.split("/").map((name) => forms(decodeURIComponent(name)));
		return names[0].map((_, form) => {
			const varied = new URL(url);
			varied.pathname = names.map((name) => encodeURIComponent(name[form]).replace(/%3A/gi, ":")).join("/");
			return varied.href;
		});
	} catch {
		return []; // Malformed: resolving it as written reports it.
	}
}

/**
 * The existing entry `filePath` names, as Pi 1.11.0's tools find it (its `resolveReadPath`, which it doesn't export):
 * the first spelling that names an entry, the path as written first and also when none does.
 */
export function findPath(filePath: string, cwd: string): { spelling: string; absolutePath: string } {
	const others = filePath.startsWith("file://") ? urlForms(filePath) : forms(filePath);
	for (const spelling of new Set([filePath, ...others])) {
		const absolutePath = resolveToCwd(spelling, cwd);
		try {
			lstatSync(absolutePath);
		} catch (error) {
			// Any other failure is an entry's: the tool that opens it reports why it can't.
			if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
		}
		return { spelling, absolutePath };
	}
	return { spelling: filePath, absolutePath: resolveToCwd(filePath, cwd) };
}

/** Which file `absolutePath` reaches, undefined when none. */
function fileId(absolutePath: string): string | undefined {
	try {
		const { dev, ino } = statSync(absolutePath, { bigint: true });
		return `${dev}:${ino}`;
	} catch {
		return undefined;
	}
}

/** The key each decomposed path had while its file existed, for when the file is gone. */
const decomposedKeys = new Map<string, string>();

/** `absolutePath` as a key: macOS file systems take a name composed (NFC) and decomposed (NFD) as one file; a mount may not. */
export function fileKey(absolutePath: string): string {
	const composed = absolutePath.normalize("NFC");
	if (process.platform !== "darwin" || composed === absolutePath) return absolutePath;
	const id = fileId(absolutePath);
	if (id !== undefined) decomposedKeys.set(absolutePath, id === fileId(composed) ? composed : absolutePath);
	return decomposedKeys.get(absolutePath) ?? composed;
}

/** Whether two paths reach one existing file: through links, or by any spelling the file system takes. */
export function isSameFile(a: string, b: string): boolean {
	const id = fileId(a);
	return id !== undefined && id === fileId(b);
}

// Name a file from the cwd, as read and edit resolve paths; a file outside it keeps its absolute path.
export function cwdDisplayPath(cwd: string, absolutePath: string): string {
	const rel = relative(cwd, absolutePath);
	return !rel || isAbsolute(rel) || rel.split(sep)[0] === ".." ? absolutePath : rel;
}
