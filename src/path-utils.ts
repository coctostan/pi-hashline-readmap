import * as os from "os";
import { isAbsolute, relative, resolve as resolvePath, sep } from "path";

function expandPath(filePath: string): string {
	if (filePath === "~") return os.homedir();
	if (filePath.startsWith("~/")) return os.homedir() + filePath.slice(1);
	return filePath;
}

// Resolve a path as written, as Pi's tools do: only a leading ~ is expanded.
export function resolveToCwd(filePath: string, cwd: string): string {
	const expanded = expandPath(filePath);
	return isAbsolute(expanded) ? expanded : resolvePath(cwd, expanded);
}

// Name a file from the cwd, as read and edit resolve paths; a file outside it keeps its absolute path.
export function cwdDisplayPath(cwd: string, absolutePath: string): string {
	const rel = relative(cwd, absolutePath);
	return !rel || isAbsolute(rel) || rel.split(sep)[0] === ".." ? absolutePath : rel;
}
