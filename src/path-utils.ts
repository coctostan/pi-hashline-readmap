import * as os from "os";
import { isAbsolute, relative, resolve as resolvePath, sep } from "path";

const UNICODE_SPACES = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;

function normalizeUnicodeSpaces(str: string): string {
	return str.replace(UNICODE_SPACES, " ");
}

function normalizeAtPrefix(filePath: string): string {
	return filePath.startsWith("@") ? filePath.slice(1) : filePath;
}

function expandPath(filePath: string): string {
	const normalized = normalizeUnicodeSpaces(normalizeAtPrefix(filePath));
	if (normalized === "~") return os.homedir();
	if (normalized.startsWith("~/")) return os.homedir() + normalized.slice(1);
	return normalized;
}

export function resolveToCwd(filePath: string, cwd: string): string {
	const expanded = expandPath(filePath);
	return isAbsolute(expanded) ? expanded : resolvePath(cwd, expanded);
}

// Name a file from the cwd, as read and edit resolve paths; a file outside it keeps its absolute path.
export function cwdDisplayPath(cwd: string, absolutePath: string): string {
	const rel = relative(cwd, absolutePath);
	return !rel || isAbsolute(rel) || rel.split(sep)[0] === ".." ? absolutePath : rel;
}
