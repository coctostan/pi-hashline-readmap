import { withFileMutationQueue, type ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Text } from "@earendil-works/pi-tui";
import { Type } from "typebox";
import { existsSync, readFileSync } from "node:fs";
import { cwdDisplayPath, resolveToCwd } from "./path-utils.js";
import { resolveMutationTargetPath, writeFileAtomically } from "./fs-write.js";
import { ensureHashInit, formatHashlineDisplay, splitDisplayLines } from "./hashline.js";
import { buildPtcError, buildPtcLine, buildPtcWarning, type PtcLine, type PtcWarning } from "./ptc-value.js";
import type { ServedLines } from "./served-lines.js";
import { packageFileUrl } from "./package-root.js";
import { looksLikeBinary } from "./binary-detect.js";
import { getOrGenerateMap } from "./map-cache.js";
import { formatFileMapWithBudget } from "./readmap/formatter.js";
import { buildContextHygieneMetadata, buildFileResource, type ContextHygieneMetadata } from "./context-hygiene.js";
import { defineToolPromptMetadata } from "./tool-prompt-metadata.js";
import { buildPendingWritePreviewData, buildWritePreviewKey, resolvePendingDiffPreview, type PendingDiffPreviewResult } from "./pending-diff-preview.js";
import { generateCompactOrFullDiff, normalizeToLF, hasBareCarriageReturn } from "./edit-diff.js";
import { buildDiffData, type DiffData } from "./diff-data.js";
import { clampLineToWidth, clampLinesToWidth, isRendererExpanded, linkToolPath, renderToolLabel, summaryLine } from "./tui-render-utils.js";
import { DiffPreviewComponent } from "./tui-diff-component.js";
import {
  buildRequiredNullParameterError,
  normalizeToolParameters,
} from "./normalize-tool-params.js";

const WRITE_PENDING_PREVIEW_STATE_KEY = "hashline-write-pending-preview";

const CONTENT_PREVIEW_MAX_LINES = 200;

function formatContentPreviewLines(content: string, theme: any): string[] {
  const lines = content.split("\n");
  // Drop the single trailing blank produced by a terminal newline so the
  // preview reads naturally.
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  const shown = lines.slice(0, CONTENT_PREVIEW_MAX_LINES);
  // Right-align line numbers so the body has a stable column for the content.
  // The dim gutter ("  N │ ") visually distinguishes the body from the
  // "↳ created / pending create" header above it without re-introducing
  // diff chrome (no +/- marker, no red/green tint).
  const width = String(shown.length).length;
  // Bind theme.fg so we keep its `this` (the Theme uses internal state); fall back
  // to an identity tint when no theme is provided (e.g. in tests).
  const fg = typeof theme?.fg === "function" ? (style: string, text: string) => theme.fg(style, text) : (_style: string, text: string) => text;
  const formatted = shown.map((line, index) => {
    const gutter = fg("dim", `${String(index + 1).padStart(width, " ")} │ `);
    return `  ${gutter}${line}`;
  });
  if (lines.length > CONTENT_PREVIEW_MAX_LINES) {
    formatted.push(`  ${fg("dim", `… ${lines.length - CONTENT_PREVIEW_MAX_LINES} more lines not shown`)}`);
  }
  return formatted;
}

function pendingWritePreviewParts(summary: string, preview: PendingDiffPreviewResult | undefined, expanded: boolean, theme: any): { lines: string[]; diffData?: DiffData } {
  if (!expanded || !preview || preview.type !== "ok") return { lines: summary.split("\n") };
  const headerLine = summaryLine(preview.data.headerLabel, { hidden: false });
  if (!preview.data.fileExistedBeforeWrite) {
    return { lines: [summary, headerLine, ...formatContentPreviewLines(preview.data.nextContent, theme)] };
  }
  const diffData = buildDiffData({
    path: preview.data.filePath,
    oldContent: preview.data.previousContent,
    newContent: preview.data.nextContent,
    diff: preview.data.diff,
  });
  return { lines: [summary, headerLine], diffData };
}

const MAX_LINES = 2000;
const MAX_BYTES = 50 * 1024;
/**
 * Visible result for writes whose anchors exceed MAX_LINES / MAX_BYTES. ASCII only: a single
 * non-Latin-1 character makes QuickJS store the whole codemode payload as 16-bit text (#273).
 */
export function formatCompactWriteSummary(displayPath: string, totalLines: number, bytes: number): string {
  return `Wrote ${displayPath} (${totalLines} ${totalLines === 1 ? "line" : "lines"}, ${bytes} bytes). `
    + `Anchors omitted for writes over ${MAX_LINES} lines or ${MAX_BYTES / 1024} KB of anchors; `
    + "use read with offset/limit to get anchors before editing.";
}
const WRITE_PROMPT_METADATA = defineToolPromptMetadata({
  promptUrl: packageFileUrl("prompts", "write.md"),
  promptSnippet: "Create or overwrite a complete file and return edit anchors",
  promptGuidelines: [
    "Use write to create new files or intentionally replace whole files.",
    "Use edit instead of write for small changes or appends to existing files.",
    "Remember write overwrites existing files without confirmation.",
  ],
});

type WriteDiffFields = {
  diff?: string;
  diffData?: DiffData;
};

export interface WriteResult extends WriteDiffFields {
  text: string;
  warnings: string[];
  writeState?: "created" | "overwritten";
  ptcValue: {
    tool: "write";
    path: string;
    lines: PtcLine[];
    warnings: PtcWarning[];
    diff?: string;
    diffData?: DiffData;
    map?: { appended: boolean };
    /** Large write: anchors, diff, and diffData omitted; use read for anchors. */
    truncated?: true;
    totalLines?: number;
    bytes?: number;
  };
  contextHygiene: ContextHygieneMetadata;
}

function readPreviousTextForDiff(filePath: string): string {
  try {
    if (!existsSync(filePath)) return "";
    const previous = readFileSync(filePath);
    if (looksLikeBinary(previous)) return "";
    return previous.toString("utf-8");
  } catch {
    return "";
  }
}

function generateWriteDiff(previousContent: string, nextContent: string): { diff: string; firstChangedLine: number | undefined } {
  if (previousContent !== "") return generateCompactOrFullDiff(previousContent, nextContent);
  const normalizedNext = normalizeToLF(nextContent);
  if (normalizedNext === "") return { diff: "", firstChangedLine: undefined };
  const lines = normalizedNext.split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  const width = String(lines.length).length;
  return {
    diff: lines.map((line, index) => `+${String(index + 1).padStart(width, " ")} ${line}`).join("\n"),
    firstChangedLine: 1,
  };
}

export interface WriteToolOptions {
  onFileAnchored?: (absolutePath: string) => void;
  served?: ServedLines;
  /** The write showed no anchors (binary, over the anchor budget, or refused), so earlier ones are stale. */
  onFileStale?: (absolutePath: string) => void;
}

type MappedFsError = {
  code: "permission-denied" | "path-is-directory" | "fs-error";
  message: string;
  includeMeta: boolean;
};

function mapFsWriteError(err: any, path: string): MappedFsError {
  const phase: "mkdir" | "write" | undefined = err?.__phase;
  const fsCode = err?.code as string | undefined;

  if (fsCode === "EACCES" || fsCode === "EPERM") {
    return {
      code: "permission-denied",
      message: `Permission denied — cannot write: ${path}`,
      includeMeta: false,
    };
  }
  if (fsCode === "EISDIR") {
    return {
      code: "path-is-directory",
      message: `Path is a directory — cannot overwrite: ${path}`,
      includeMeta: false,
    };
  }
  if (fsCode === "ENOENT" && phase === "mkdir") {
    return {
      code: "fs-error",
      message: `Cannot create parent directories for ${path}: ${err?.message ?? String(err)}`,
      includeMeta: true,
    };
  }
  if (fsCode === "ENOSPC") {
    return {
      code: "fs-error",
      message: `No space left on device — cannot write: ${path}`,
      includeMeta: true,
    };
  }
  if (fsCode === "EROFS") {
    return {
      code: "fs-error",
      message: `Read-only filesystem — cannot write: ${path}`,
      includeMeta: true,
    };
  }
  return {
    code: "fs-error",
    message: `Error writing ${path}: ${err?.message ?? String(err)}`,
    includeMeta: true,
  };
}

export async function executeWrite(opts: {
  path: string;
  content: string;
  map?: boolean;
  /** What the model was shown; this write's moves and rows are recorded in it. */
  served?: ServedLines;
  cwd?: string;
}): Promise<WriteResult> {
  await ensureHashInit();

  const { path: filePath, content, map: requestMap, cwd, served } = opts;
  const warnings: string[] = [];
  const ptcWarnings: PtcWarning[] = [];
  const contextHygiene = buildContextHygieneMetadata({
    tool: "write",
    classification: "mutation",
    resources: [buildFileResource(filePath)],
  });

  if (hasBareCarriageReturn(content)) {
    const message = "File content contains bare CR (\\r) line endings; write refuses to emit anchors that read/edit would normalize differently.";
    warnings.push(message);
    ptcWarnings.push(buildPtcWarning("bare-cr", message));
    return {
      text: `Cannot write ${filePath}\n⚠️ ${message}`,
      warnings,
      ptcValue: {
        tool: "write",
        path: filePath,
        lines: [],
        warnings: ptcWarnings,
      },
      contextHygiene,
    };
  }
  const previousContent = readPreviousTextForDiff(filePath);
  const existedBeforeWrite = existsSync(filePath);

  // Atomic write (handles parent-dir creation, symlinks, hard links)
  try {
    await writeFileAtomically(filePath, content);
  } catch (err: any) {
    err.__phase = "write";
    throw err;
  }


  // Binary detection
  if (looksLikeBinary(Buffer.from(content, "utf-8"))) {
    served?.forget(filePath);
    warnings.push("File content appears to be binary.");
    ptcWarnings.push(buildPtcWarning("binary-content", "File content appears to be binary."));
    return {
      text: `Wrote ${filePath}\n⚠️ File content appears to be binary — hashlines not generated.`,
      warnings,
      writeState: existedBeforeWrite ? "overwritten" : "created",
      ptcValue: {
        tool: "write",
        path: filePath,
        lines: [],
        warnings: ptcWarnings,
      },
      contextHygiene,
    };
  }

  const displayPath = cwd ? cwdDisplayPath(cwd, filePath) : filePath;
  const writeState: "created" | "overwritten" = existedBeforeWrite ? "overwritten" : "created";

  // Compute hashlines. Writes whose anchors would exceed the visible budget return a
  // compact summary and a bounded structured value instead (#273).
  const rawLines = splitDisplayLines(content);
  const ptcLines: PtcLine[] = [];
  let text = "";
  let compact = rawLines.length > MAX_LINES;
  if (!compact) {
    const displayLines: string[] = [];
    for (let i = 0; i < rawLines.length; i++) {
      const lineNum = i + 1;
      ptcLines.push(buildPtcLine(lineNum, rawLines[i]));
      displayLines.push(formatHashlineDisplay(lineNum, rawLines[i]));
    }
    text = displayLines.join("\n");
    compact = Buffer.byteLength(text, "utf8") > MAX_BYTES;
  }
  const contentBytes = Buffer.byteLength(content, "utf8");
  if (compact) {
    served?.forget(filePath);
    ptcLines.length = 0;
    text = formatCompactWriteSummary(displayPath, rawLines.length, contentBytes);
    const omittedMessage = `Anchors omitted: ${rawLines.length} lines exceed the write anchor budget (${MAX_LINES} lines / ${MAX_BYTES / 1024} KB); use read with offset/limit for anchors.`;
    warnings.push(omittedMessage);
    ptcWarnings.push(buildPtcWarning("anchors-omitted", omittedMessage));
  }

  // Optional structural map
  let mapAppended = false;
  if (requestMap) {
    try {
      const fileMap = await getOrGenerateMap(filePath);
      if (fileMap) {
        const mapText = formatFileMapWithBudget(fileMap);
        if (mapText) {
          text += "\n\n" + mapText;
          mapAppended = true;
        }
      }
    } catch {
      // Map generation failure is non-fatal
    }
  }

  if (compact) {
    return {
      text,
      warnings,
      writeState,
      ptcValue: {
        tool: "write",
        path: displayPath,
        lines: [],
        warnings: ptcWarnings,
        truncated: true,
        totalLines: rawLines.length,
        bytes: contentBytes,
        ...(requestMap !== undefined ? { map: { appended: mapAppended } } : {}),
      },
      contextHygiene,
    };
  }

  const normalizedPrevious = normalizeToLF(previousContent);
  const normalizedNext = normalizeToLF(content);
  // As edit: anchors shown before this write follow their lines to where the write moved them.
  if (existedBeforeWrite) served?.remapAfterWrite(filePath, normalizedPrevious.split("\n"), normalizedNext.split("\n"));
  // The write shows every row; a row shown again names that row, as after a re-read.
  served?.record(filePath, ptcLines, !existedBeforeWrite);
  const diffResult = generateWriteDiff(normalizedPrevious, normalizedNext);
  const diffData = buildDiffData({
    path: filePath,
    oldContent: normalizedPrevious,
    newContent: normalizedNext,
    diff: diffResult.diff,
  });

  return {
    text,
    warnings,
    writeState,
    diff: diffResult.diff,
    diffData,
    ptcValue: {
      tool: "write",
      path: displayPath,
      lines: ptcLines,
      warnings: ptcWarnings,
      diff: diffResult.diff,
      diffData,
      ...(requestMap !== undefined ? { map: { appended: mapAppended } } : {}),
    },
    contextHygiene,
  };
}

const WRITE_PARAMETERS = Type.Object({
  path: Type.String({ description: "New or existing file path; fully overwrites target" }),
  content: Type.String({ description: "Complete content; bare CR refused; binary gets no anchors" }),
  map: Type.Optional(Type.Boolean({ description: "Request a structural map after writing" })),
});

/** The collapsed row's label; none for a malformed file URL, which execution reports. */
function pendingWriteLabel(path: string, cwd: string): string[] {
  try {
    return [summaryLine(existsSync(resolveToCwd(path, cwd)) ? "pending overwrite" : "pending create", { hidden: true })];
  } catch {
    return [];
  }
}

export function registerWriteTool(pi: ExtensionAPI, options: WriteToolOptions = {}) {
  const tool = {
    name: "write",
    label: "write",
    // As edit: a batch containing a write runs in call order.
    executionMode: "sequential" as const,
    description: WRITE_PROMPT_METADATA.description,
    promptSnippet: WRITE_PROMPT_METADATA.promptSnippet,
    promptGuidelines: WRITE_PROMPT_METADATA.promptGuidelines,
    parameters: WRITE_PARAMETERS,
    constrainedSampling: { type: "json_schema", strict: "prefer" } as const,
    async execute(_toolCallId: string, params: { path: string; content: string; map?: boolean }, _signal: AbortSignal | undefined, _onUpdate: any, ctx: any): Promise<any> {
      const normalized = normalizeToolParameters(WRITE_PARAMETERS, params);
      if (normalized.requiredNull) {
        return buildRequiredNullParameterError("write", normalized.requiredNull);
      }
      // Pi hosts convert numbers/booleans to strings before execute; direct callers do not.
      // Reject anything that is still not a string instead of failing deep inside the write.
      const rawWriteParams = normalized.value as Record<string, unknown>;
      for (const key of ["path", "content"] as const) {
        const value = rawWriteParams[key];
        if (typeof value !== "string") {
          const received = Array.isArray(value) ? "array" : typeof value;
          const message = `Invalid ${key}: expected string, received ${received}.`;
          return {
            content: [{ type: "text" as const, text: message }],
            isError: true,
            details: {
              ptcValue: { tool: "write" as const, ok: false, error: buildPtcError("invalid-type", message) },
            },
          };
        }
      }
      const normalizedParams = normalized.value as {
        path: string;
        content: string;
        map?: boolean;
      };
      const cwd = ctx?.cwd ?? process.cwd();
      const absolutePath = resolveToCwd(normalizedParams.path, cwd);
      // Best-effort: resolve the symlink/hard-link target so aliases serialize on
      // one queue key. If resolution itself fails (e.g. ELOOP), fall back to the
      // literal path; writeFileAtomically re-resolves and surfaces the error
      // through the structured fs-error envelope in the catch below.
      let queueKey = absolutePath;
      try {
        queueKey = await resolveMutationTargetPath(absolutePath);
      } catch {
        // keep queueKey = absolutePath
      }
      return withFileMutationQueue(queueKey, async () => {
        let result: WriteResult;
        try {
          result = await executeWrite({
            path: absolutePath,
            content: normalizedParams.content,
            map: normalizedParams.map,
            served: options.served,
            cwd,
          });
        } catch (err: any) {
          const mapped = mapFsWriteError(err, absolutePath);
          return {
            content: [{ type: "text" as const, text: mapped.message }],
            isError: true,
            details: {
              ptcValue: {
                tool: "write" as const,
                path: absolutePath,
                lines: [] as PtcLine[],
                warnings: [] as PtcWarning[],
                ok: false,
                error: buildPtcError(
                  mapped.code,
                  mapped.message,
                  undefined,
                  mapped.includeMeta ? { fsCode: err?.code, fsMessage: err?.message } : undefined,
                ),
              },
              warnings: [] as string[],
            },
          };
        }

        if (result.ptcValue.lines.length > 0) options.onFileAnchored?.(absolutePath);
        else options.onFileStale?.(absolutePath);

        const bareCrWarning = result.ptcValue.warnings.find((w) => w.code === "bare-cr");
        if (bareCrWarning) {
          return {
            content: [{ type: "text" as const, text: result.text }],
            isError: true,
            details: {
              ptcValue: {
                ...result.ptcValue,
                ok: false,
                error: buildPtcError("bare-cr", bareCrWarning.message),
              },
              warnings: result.warnings,
              contextHygiene: result.contextHygiene,
            },
          };
        }

        return {
          content: [{ type: "text" as const, text: result.text }],
          details: {
            ...(result.diff !== undefined ? { diff: result.diff } : {}),
            ...(result.diffData !== undefined ? { diffData: result.diffData } : {}),
            ...(result.writeState ? { writeState: result.writeState } : {}),
            ptcValue: result.ptcValue,
            warnings: result.warnings,
            contextHygiene: result.contextHygiene,
          },
        };
      });
    },
    renderCall(args: any, theme: any, context: any = {}) {
      const { path, content } = args as { path: string; content?: string };
      const cwd = context.cwd ?? process.cwd();
      const label = renderToolLabel(theme, "write");
      const lineCount = typeof content === "string" ? content.split("\n").length : 0;
      const bytes = typeof content === "string" ? Buffer.byteLength(content, "utf8") : 0;
      const renderedPath = typeof path === "string"
        ? linkToolPath(theme.fg("muted", path), path, cwd, true)
        : theme.fg("toolOutput", "...");
      let text = clampLineToWidth(`${label} ${renderedPath}${typeof content === "string" ? ` (${lineCount} ${lineCount === 1 ? "line" : "lines"} • ${bytes} B)` : ""}`, context.width);
      // Once execution has started, the pending preview's only job is done:
      // renderResult will carry the story ("↳ created" / "↳ overwritten" with
      // expandable content or diff). Showing the "↳ pending…" sub-line and
      // its preview alongside the final result is just duplicate noise — the
      // pre-execution state can no longer change in any meaningful way.
      if (context.executionStarted) {
        const textComponent = (context.lastComponent && !(context.lastComponent instanceof DiffPreviewComponent))
          ? context.lastComponent
          : new Text("", 0, 0);
        textComponent.setText(text);
        return textComponent;
      }
      const expanded = !!context.expanded;
      const argsStable = context.argsComplete === true;
      const previewEligible = argsStable && expanded;
      const previewKey = previewEligible ? buildWritePreviewKey(args ?? {}) : undefined;
      const preview = previewEligible
        ? resolvePendingDiffPreview(
            context,
            WRITE_PENDING_PREVIEW_STATE_KEY,
            previewKey,
            () => buildPendingWritePreviewData(args ?? {}, context.cwd ?? process.cwd()),
          )
        : undefined;
      const parts: { lines: string[]; diffData?: DiffData } = !expanded && argsStable && typeof path === "string" && typeof content === "string"
        ? {
            lines: [
              text,
              ...pendingWriteLabel(path, cwd),
            ],
          }
        : pendingWritePreviewParts(text, preview, expanded, theme);
      if (parts.diffData) {
        const diffComponent = context.lastComponent instanceof DiffPreviewComponent
          ? context.lastComponent
          : new DiffPreviewComponent({ prefixLines: parts.lines, diffData: parts.diffData, theme, expanded: true });
        diffComponent.update({ prefixLines: parts.lines, diffData: parts.diffData, theme, expanded: true });
        return diffComponent;
      }
      const textComponent = (context.lastComponent && !(context.lastComponent instanceof DiffPreviewComponent))
        ? context.lastComponent
        : new Text("", 0, 0);
      textComponent.setText(clampLinesToWidth(parts.lines, context.width).join("\n"));
      return textComponent;
    },
    renderResult(result: any, options: any, theme: any, context: any = {}) {
      const expanded = isRendererExpanded(options, context);
      const width = context.width ?? options?.width;
      const details = result.details ?? {};
      const output = result.content?.[0]?.type === "text" ? result.content[0].text : "";
      if (result.isError || details.ptcValue?.ok === false) {
        const firstLine = output.split("\n")[0] || "write failed";
        const body = expanded && output ? output : firstLine;
        return new Text(clampLinesToWidth(summaryLine(body).split("\n"), width).join("\n"), 0, 0);
      }
      const diffData = details.diffData;
      const state = details.writeState === "overwritten" ? "overwritten" : "created";
      // Pure creates: render the new file's contents on expand (no diff chrome)
      // instead of a diff body — every line is an add, so the gutter, line
      // numbers, and red/green tinting are noise.
      if (state === "created") {
        const ptcLines = (details.ptcValue?.lines ?? []) as Array<{ raw: string }>;
        const hasContent = ptcLines.length > 0;
        const header = summaryLine(state, { hidden: hasContent && !expanded });
        const lines = header.split("\n");
        if (expanded && hasContent) {
          const content = ptcLines.map((l) => l.raw).join("\n");
          lines.push(...formatContentPreviewLines(content, theme));
        }
        return new Text(clampLinesToWidth(lines, width).join("\n"), 0, 0);
      }
      // Overwrite: the old vs new comparison still carries signal — keep the diff UI.
      const hasExpandableDiff = !!diffData;
      let text = summaryLine(state, { hidden: hasExpandableDiff && !expanded });
      if (expanded && hasExpandableDiff) {
        const diffComponent = context.lastComponent instanceof DiffPreviewComponent
          ? context.lastComponent
          : new DiffPreviewComponent({ prefixLines: text.split("\n"), diffData, theme, expanded: true });
        diffComponent.update({ prefixLines: text.split("\n"), diffData, theme, expanded: true });
        return diffComponent;
      }
      return new Text(clampLinesToWidth(text.split("\n"), width).join("\n"), 0, 0);
    },
  } satisfies Parameters<ExtensionAPI["registerTool"]>[0];
  pi.registerTool(tool);
  return tool;
}
