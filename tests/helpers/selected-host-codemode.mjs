import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";
import { selectCompatHost } from "../../scripts/pi-compat-host.mjs";
const { host, version } = selectCompatHost(process.argv[2]);
const hostRequire = createRequire(join(host, "package.json"));
const coreManifest = hostRequire.resolve("@earendil-works/pi-agent-core/package.json");
assert.equal(JSON.parse(readFileSync(coreManifest, "utf8")).version, version);
const { runToolCall } = await import(pathToFileURL(join(dirname(coreManifest), "dist/agent-loop.js")));
const { discoverAndLoadExtensions, wrapRegisteredTool, ExtensionRunner, SessionManager } =
  await import(pathToFileURL(join(host, "dist/index.js")));
const { executeCodemode } = await import(pathToFileURL(join(host, "dist/extensions/codemode/execute.js")));
const { createCodemodeDescription, createCodemodeToolDefinition, DEFAULT_CODEMODE_INLINE_BUDGET } =
  await import(pathToFileURL(join(host, "dist/extensions/codemode/tool.js")));
const root = mkdtempSync(join(tmpdir(), "pi-262-host-boundary-"));
const cwd = join(root, "cwd");
const agentDir = join(root, "agent");
mkdirSync(cwd);
mkdirSync(agentDir);
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const byte of body) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, body, checksum]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(1, 0);
header.writeUInt32BE(1, 4);
header[8] = 8;
header[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.from([0, 255, 0, 0, 255]))), chunk("IEND", Buffer.alloc(0)),
]);
const imagePaths = new Set();
try {
  writeFileSync(join(cwd, "fixture.png"), png);
  writeFileSync(join(cwd, "magic.dat"), png);
  if (process.env.PI_CODEMODE_BASH === "1") {
    execFileSync("git", ["init", "-q", cwd]);
    // More than the 20 commits the removed `git log` compaction kept, so a cut would show.
    for (let i = 0; i < 25; i++) {
      writeFileSync(join(cwd, "seed.txt"), String(i));
      execFileSync("git", ["add", "seed.txt"], { cwd });
      execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.test",
        "commit", "-qm", "subject " + i, "-m", "detail ".repeat(80)], { cwd });
    }
  }
  // Load the checkout's source explicitly: a repo dist/ (npm ci runs prepare) must not be tested instead.
  const loaded = await discoverAndLoadExtensions([resolve(process.cwd(), "index.ts")], cwd, agentDir);
  assert.deepEqual(loaded.errors, []);
  assert.equal(loaded.extensions.length, 1);
  const extension = loaded.extensions[0];
  // A fixture extension the runner holds ahead of this checkout, so its handlers run first.
  const ahead = process.env.PI_CODEMODE_EXTENSION_BEFORE
    ? await discoverAndLoadExtensions([resolve(process.env.PI_CODEMODE_EXTENSION_BEFORE)], cwd, agentDir)
    : { extensions: [], errors: [] };
  assert.deepEqual(ahead.errors, []);
  assert.equal(extension.resolvedPath, resolve("index.ts"), "selected host must load this checkout");
  const cancelMode = process.env.PI_CODEMODE_CANCEL === "1";
  const scriptAbort = new AbortController();
  let cancelStarted = false;
  let cancelObserved = false;
  if (cancelMode) {
    const definition = extension.tools.get("read").definition;
    const originalExecute = definition.execute;
    definition.execute = async function (...args) {
      if (args[1]?.path !== "fixture.png") return originalExecute.apply(this, args);
      const signal = args[2];
      assert.ok(signal instanceof AbortSignal, "nested cancellation signal");
      cancelStarted = true;
      await new Promise(resolve => {
        const onAbort = () => { cancelObserved = true; resolve(); };
        signal.addEventListener("abort", onAbort, { once: true });
        if (signal.aborted) onAbort();
        else queueMicrotask(() => scriptAbort.abort());
      });
      throw new Error("cancel fixture stopped");
    };
  }
  let permissionBlocks = 0;
  let blockedWriteExecutions = 0;
  const permissionMode = process.env.PI_CODEMODE_PERMISSION === "1";
  if (permissionMode) {
    writeFileSync(join(cwd, "blocked.txt"), "KEEP\n");
    extension.handlers.get("tool_call").push(event => {
      if (event.toolName === "write" && event.input.path === "blocked.txt") {
        assert.equal(event.parentToolCallId, "script", "nested permission parent");
        permissionBlocks++;
        return { block: true, reason: "fixture permission denied" };
      }
    });
  }
  if (process.env.PI_COMPAT_REQUIRE_NU === "1") assert.ok(extension.tools.has("nu"));
  const programSettings = process.env.PI_CODEMODE_PROGRAM ? JSON.parse(process.env.PI_CODEMODE_PROGRAM) : undefined;
  const sessionManager = programSettings?.persist
    ? SessionManager.create(cwd, join(root, "sessions"))
    : SessionManager.inMemory(cwd);
  if (programSettings?.persist) {
    sessionManager.appendMessage({ role: "user", content: [{ type: "text", text: "Recipe persistence fixture" }], timestamp: 0 });
  }
  const runner = new ExtensionRunner([...ahead.extensions, ...loaded.extensions], loaded.runtime, cwd, sessionManager, {});
  const handlerErrors = [];
  runner.onError((error) => handlerErrors.push(error));
  runner.bindCore({
    sendMessage() {}, sendUserMessage() {}, appendEntry() { return ""; }, setSessionName() {},
    getSessionName() { return ""; }, setLabel() {},
    getActiveTools: () => [...extension.tools.keys()], getAllTools: () => [...extension.tools.keys()],
    setActiveTools() {}, refreshTools() {}, getCommands: () => [], setModel: async () => true,
    getThinkingLevel: () => "off", setThinkingLevel() {},
  }, {
    getModel: () => undefined, getScopedModels: () => [], isIdle: () => true,
    isProjectTrusted: () => true, getSignal: () => undefined, abort() {},
    hasPendingMessages: () => false, shutdown() {}, getContextUsage: () => undefined,
    compact() {}, getSystemPrompt: () => "",
  });
  const tools = [...extension.tools.values()].map(registered => {
    const wrapped = wrapRegisteredTool(registered, runner);
    return {
      ...wrapped,
      execute(...args) {
        if (wrapped.name === "write" && args[1]?.path === "blocked.txt") blockedWriteExecutions++;
        return wrapped.execute(...args);
      },
    };
  });
  const declared = [...extension.tools.values()].map((registered) => registered.definition);
  if (process.env.PI_CODEMODE_DISCOVERY === "1") {
    const inline = createCodemodeDescription(declared, { inlineBudget: 3000 });
    const tick = String.fromCharCode(96);
    for (const name of ["read", "edit", "grep", "ast_search", "write", "find", "ls", "bash", ...(extension.tools.has("nu") ? ["nu"] : [])]) {
      assert.ok(inline.includes("### " + tick + name + tick), name + " must fit the default inline budget");
    }
  }
  const nativeImages = [];
  let directBashRaw;
  let largeBash;
  let serial = 0;
  const presentedBash = [];
  async function invoke(name, args, nested = true, signal) {
    const id = "call-" + serial++;
    const call = { type: "toolCall", id, name, arguments: args };
    const parent = nested ? { parentToolCallId: "script" } : {};
    return runToolCall(call, {
      tools, signal, assistantMessage: { role: "assistant", content: [call] }, context: { messages: [], tools },
      beforeToolCall: ({ args }) => runner.emitToolCall({ type: "tool_call", toolName: name, toolCallId: id, input: args, ...parent }),
      afterToolCall: async ({ args, result, isError }) => {
        if (name === "read") {
          const attachment = result.content.find(item => item.type === "image");
          if (attachment) {
            assert.equal(result.structuredContent.data, attachment.data, "native image bytes");
            assert.equal(result.structuredContent.mimeType, attachment.mimeType, "native image MIME");
            nativeImages.push(attachment);
          }
        }
        const override = await runner.emitToolResult({ type: "tool_result", toolName: name, toolCallId: id, input: args, ...result, isError, ...parent });
        // Pi's own truncation notice joins a truncated result's text, so only whole outputs compare.
        // structuredContent keeps up to 1 MB while the text keeps 2000 lines or 50 KB: Pi's text cut is details.truncation.
        if (process.env.PI_CODEMODE_BASH === "1" && name === "bash" && !isError && result.details?.truncation === undefined) {
          assert.equal(override.structuredContent, result.structuredContent, "Bash raw object must survive hook by identity");
          const text = override.content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
          const raw = result.structuredContent.output;
          assert.ok(text === raw || (text.startsWith(raw + "\n\n[Hint: ") && !text.slice(raw.length + 2).includes("\n")),
            "Bash presentation is Pi's own output plus any hint: " + args.command);
          if (args.command === "git log -25" && nested && directBashRaw !== undefined) {
            assert.equal(raw, directBashRaw, "direct and nested native raw output");
          }
          presentedBash.push(args.command);
        }
        if (name === "bash" && args.command === "seq 1 5000") {
          const textOf = value => value.content.filter(c => c.type === "text").map(c => c.text).join("\n");
          largeBash = { piText: textOf(result), text: textOf(override ?? result), details: (override ?? result).details };
        }
        return override;
      },
    });
  }
  if (process.env.PI_CODEMODE_DIRECT_IMAGE === "1") {
    const directImage = await invoke("read", { path: "fixture.png" }, false);
    assert.equal(directImage.isError, false);
    assert.ok(directImage.result.content.some(c => c.type === "image"));
    assert.equal(directImage.result.structuredContent.type, "image");
    assert.ok(!JSON.stringify(directImage.result.details ?? {}).includes(directImage.result.structuredContent.data));
  }
  if (process.env.PI_CODEMODE_VISIBLE === "1") {
    writeFileSync(join(cwd, "visible.ts"), "export const visible = 1;\n");
    const visible = await invoke("read", { path: "visible.ts" }, false);
    assert.equal(visible.isError, false);
  }
  let directBashChecked = false;
  if (process.env.PI_CODEMODE_BASH === "1") {
    const direct = await invoke("bash", { command: "git log -25" }, false);
    assert.equal(direct.isError, false, "direct Bash succeeded");
    directBashRaw = direct.result.structuredContent.output;
    assert.deepEqual(direct.result.content.filter(item => item.type === "text").map(item => item.text), [directBashRaw],
      "direct Bash presentation is its native output");
    assert.equal(directBashRaw.split("\ncommit ").length, 25, "all 25 commits reach the model");
    directBashChecked = true;
  }
  if (process.env.PI_CODEMODE_BASH_LARGE === "1") {
    assert.equal((await invoke("bash", { command: "seq 1 5000" }, false)).isError, false, "large Bash succeeded");
  }
  const ctx = { cwd, tools: declared, sessionManager,
    executeTool: (name, args, options = {}) => invoke(name, args, true, options.signal) };
  if (process.env.PI_CODEMODE_PROGRAM) {
    const program = JSON.parse(process.env.PI_CODEMODE_PROGRAM);
    for (const [path, content] of Object.entries(program.files ?? {})) {
      const target = join(cwd, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
    const results = [];
    const codemodeOptions = {
      getMode: () => program.mode ?? "on",
      getToolGuidelines: () => new Map(declared.map(tool => [tool.name, tool.promptGuidelines ?? []])),
      appendEntry: (customType, data) => ctx.sessionManager.appendCustomEntry(customType, data),
    };
    const codemode = createCodemodeToolDefinition(codemodeOptions);
    const registered = [...declared, codemode];
    const loadoutArgs = {
      declared: registered, callable: declared, registered,
      getExposure: name => name === "codemode" ? "model-only" : "direct",
      getNamespace: () => undefined,
      getPromptGuidelines: name => registered.find(tool => tool.name === name)?.promptGuidelines ?? [],
    };
    const prepared = codemode.prepareLoadout(loadoutArgs);
    // The smallest inline budget at which Pi lists every tool, searched through Pi's own cost rule.
    const sectionsAt = budget => createCodemodeToolDefinition({ ...codemodeOptions, getInlineBudget: () => budget })
      .prepareLoadout(loadoutArgs).descriptions.codemode.split("\n### `").length;
    const allSections = sectionsAt(Infinity);
    let [low, high] = [0, 1];
    while (sectionsAt(high) < allSections) [low, high] = [high, high * 2];
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2);
      if (sectionsAt(mid) < allSections) low = mid; else high = mid;
    }
    const catalogTokens = sectionsAt(low) === allSections ? low : high;
    assert.ok(sectionsAt(catalogTokens) === allSections && (catalogTokens === 0 || sectionsAt(catalogTokens - 1) < allSections),
      `catalogTokens ${catalogTokens} is not the smallest budget listing every tool`);
    const hidden = new Set(prepared.hiddenDeclarations ?? []);
    const modelTools = registered.filter(tool => !hidden.has(tool.name));
    const declarations = modelTools.map(tool => ({
      name: tool.name,
      description: prepared.descriptions?.[tool.name] ?? tool.description,
      parameters: tool.parameters,
    }));
    const serializedDeclarations = JSON.stringify(declarations);
    const loadout = {
      mode: program.mode ?? "on", defaultInlineBudget: DEFAULT_CODEMODE_INLINE_BUDGET,
      hidden: [...hidden], modelTools: modelTools.map(tool => tool.name),
      description: prepared.descriptions.codemode, descriptions: prepared.descriptions,
      declarationBytes: Buffer.byteLength(serializedDeclarations),
      estimatedDeclarationTokens: serializedDeclarations.length / 4, catalogTokens,
    };
    async function direct(name, args) {
      const started = performance.now();
      const outcome = await invoke(name, args, false);
      const text = outcome.result.content.filter(c => c.type === "text").map(c => c.text).join("\n");
      results.push({
        direct: true, failed: outcome.isError, text,
        elapsedMs: performance.now() - started,
        outputBytes: Buffer.byteLength(text),
        calls: [{ name, status: outcome.isError ? "error" : "ok" }],
      });
      return outcome;
    }
    function project(id, outcome) {
      if (outcome.isError) return {
        id, status: "rejected",
        message: outcome.result.content.filter(c => c.type === "text").map(c => c.text).join("\n"),
      };
      const value = outcome.result.structuredContent;
      if (Array.isArray(value.lines)) return {
        id, status: "fulfilled", path: value.path, range: value.range,
        continuation: value.continuation, warnings: value.warnings,
        lines: value.lines.map(line => ({ anchor: line.anchor, raw: line.raw })),
      };
      return {
        id, status: "fulfilled", totalMatches: value.totalMatches, completeness: value.completeness,
        records: value.records.filter(record => record.kind === "match")
          .map(record => ({ path: record.path, anchor: record.anchor, raw: record.raw })),
      };
    }
    let task;
    if (program.normalWorkflow === "independent") {
      const read = await direct("read", { path: "alpha.txt", limit: 1 });
      const search = await direct("grep", { path: "search.txt", pattern: "needle", limit: 100 });
      const missing = await direct("read", { path: "absent.txt" });
      task = [project("read", read), project("search", search), project("missing", missing)];
    } else if (program.normalWorkflow === "search-edit") {
      const search = await direct("grep", { path: "edit-target.txt", pattern: "TODO:", literal: true, limit: 100 });
      assert.ok(!search.isError);
      const value = search.result.structuredContent;
      assert.equal(value.completeness.search, "complete");
      assert.equal(value.completeness.omittedMatches, 0);
      const hits = value.records.filter(record => record.kind === "match" && record.raw.startsWith("TODO: change "));
      assert.ok(hits.length > 0);
      const outcome = await direct("edit", {
        path: "edit-target.txt",
        edits: hits.map(hit => ({ set_line: { anchor: hit.anchor, new_text: hit.raw.replace("TODO: change ", "DONE: ") } })),
      });
      assert.ok(!outcome.isError);
      task = { ok: outcome.result.structuredContent.ok, changed: hits.length, warnings: outcome.result.structuredContent.warnings };
    }
    const checkpoints = new Map();
    for (const step of program.steps) {
      if (step.checkpoint) {
        const leaf = ctx.sessionManager.getLeafId();
        assert.ok(leaf, "Checkpoint needs an existing session entry");
        checkpoints.set(step.checkpoint, leaf);
        continue;
      }
      if (step.branch) {
        const target = checkpoints.get(step.branch);
        assert.ok(target, "Unknown recipe checkpoint");
        ctx.sessionManager.branch(target);
        continue;
      }
      if (step.resume) {
        const path = ctx.sessionManager.getSessionFile();
        assert.ok(path, "Resume needs a persisted session");
        ctx.sessionManager = SessionManager.open(path);
        continue;
      }
      // A new turn: Pi runs the `context` handlers before the next model request.
      if (step.context) {
        await runner.emitContext([]);
        continue;
      }
      assert.equal(typeof step.code, "string", "Recipe step needs code");
      const started = performance.now();
      const result = await executeCodemode("script", { code: step.code }, undefined, undefined, ctx, codemodeOptions);
      const text = result.content.filter(c => c.type === "text").map(c => c.text).join("\n");
      const images = result.content.filter(c => c.type === "image");
      const labels = [...text.matchAll(/\[Image saved to (.+?) \((image\/[^,]+),/g)];
      for (const label of labels) imagePaths.add(label[1]);
      assert.equal(labels.length, images.length, "Each recipe image is saved");
      for (let i = 0; i < images.length; i++) {
        assert.equal(labels[i][2], images[i].mimeType);
        assert.ok(readFileSync(labels[i][1]).equals(Buffer.from(images[i].data, "base64")));
        assert.ok(!text.includes(images[i].data), "Recipe printed image base64");
      }
      const outer = await runner.emitToolResult({
        type: "tool_result", toolName: "codemode", toolCallId: "script",
        input: { code: step.code }, ...result, isError: result.isError === true,
      });
      const renderedText = (outer ?? result).content.filter(c => c.type === "text").map(c => c.text).join("\n");
      results.push({
        failed: result.isError === true,
        text: renderedText,
        images: images.map(c => ({ mimeType: c.mimeType })),
        calls: result.details.calls,
        elapsedMs: performance.now() - started,
        outputBytes: Buffer.byteLength(renderedText),
      });
    }
    assert.deepEqual(handlerErrors, []);
    console.log(JSON.stringify({
      program: true, version, host, results, loadout, task, cwd,
      storeEntries: ctx.sessionManager.getBranch()
        .filter(entry => entry.type === "custom" && entry.customType === "codemode-store")
        .map(entry => entry.data),
      files: Object.fromEntries((program.inspect ?? []).map(path => [path, readFileSync(join(cwd, path), "utf8")])),
    }));
  } else {

    const result = await executeCodemode("script", { code: process.env.PI_CODEMODE_CASE }, cancelMode ? scriptAbort.signal : undefined, undefined, ctx, {});
    const textOf = value => value.content.filter(c => c.type === "text").map(c => c.text).join("\n");
    const scriptText = textOf(result);
    const forwardedImages = result.content.filter(item => item.type === "image");
    const imageLabels = [...scriptText.matchAll(/\[Image saved to (.+?) \((image\/[^,]+),/g)];
    // Capture every generated path before assertions, retaining the existing Set-based cleanup.
    for (const match of imageLabels) imagePaths.add(match[1]);
    assert.equal(imageLabels.length, forwardedImages.length,
      "each forwarded image must report a saved file");
    for (let i = 0; i < forwardedImages.length; i++) {
      const attachment = forwardedImages[i];
      const match = imageLabels[i];
      assert.ok(nativeImages.some(native => native.data === attachment.data
        && native.mimeType === attachment.mimeType), "forwarded native image identity");
      assert.equal(match[2], attachment.mimeType, "persisted image MIME");
      assert.ok(readFileSync(match[1]).equals(Buffer.from(attachment.data, "base64")),
        "persisted image bytes");
    }
    const persistedImages = imageLabels.length;
    if (cancelMode) {
      assert.equal(result.isError, true, "cancelled script must fail");
      assert.ok(scriptText.includes("Script failed"), "cancelled script header");
      assert.equal(cancelStarted, true, "cancellation fixture started");
      assert.equal(cancelObserved, true, "nested cancellation observed");
      assert.ok(result.details.calls.some(call => call.name === "read" && call.status === "cancelled"),
        "nested call marked cancelled");
    } else {
      assert.ok(scriptText.includes("Script completed") && scriptText.includes("case=PASS"), scriptText);
    }
    if (permissionMode) {
      assert.equal(permissionBlocks, 1, "permission hook count");
      assert.equal(blockedWriteExecutions, 0, "blocked write executed");
      assert.equal(readFileSync(join(cwd, "blocked.txt"), "utf8"), "KEEP\n", "blocked write side effect");
    }
    const outer = await runner.emitToolResult({ type: "tool_result", toolName: "codemode", toolCallId: "script",
      input: {}, ...result, isError: result.isError === true });
    const staleNotice = textOf(outer ?? result).includes("[Stale read result");
    const duplicate = await runner.emitToolResult({ type: "tool_result", toolName: "codemode", toolCallId: "last",
      input: {}, content: [{ type: "text", text: "done" }], details: {}, isError: false });
    const duplicateNotice = !!duplicate && textOf(duplicate).includes("[Stale read result");
    assert.deepEqual(handlerErrors, []);
    console.log(JSON.stringify({
      version, host, completed: result.isError !== true,
      persistedImages,
      permissionBlocks, blockedWriteExecutions,
      cancelStarted, cancelObserved,
      directBashChecked, largeBash,
      images: result.content.filter(c => c.type === "image").length,
      staleNotice, duplicateNotice, presentedBash,
    }));
  }
} finally {
  for (const path of imagePaths) rmSync(path, { force: true });
  rmSync(root, { recursive: true, force: true });
}
