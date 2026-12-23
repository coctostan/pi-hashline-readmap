import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const writeFileMock = vi.fn(async () => undefined);
const handleWriteFileMock = vi.fn(async () => undefined);
const handleChmodMock = vi.fn(async () => undefined);
const handleCloseMock = vi.fn(async () => undefined);
const openMock = vi.fn(async () => ({
  writeFile: handleWriteFileMock,
  chmod: handleChmodMock,
  close: handleCloseMock,
}));
const renameMock = vi.fn(async () => undefined);
const mkdirMock = vi.fn(async () => undefined);
const unlinkMock = vi.fn(async () => undefined);
const statMock = vi.fn(async () => ({ mode: 0o100600, nlink: 1 }));
const lstatMock = vi.fn(async (_path: string) => ({ isSymbolicLink: () => false, ino: 1 }));
const readlinkMock = vi.fn(async () => "");
const realpathMock = vi.fn(async (path: string) => path);

vi.mock("node:fs/promises", () => ({
  lstat: lstatMock,
  open: openMock,
  mkdir: mkdirMock,
  readlink: readlinkMock,
  realpath: realpathMock,
  rename: renameMock,
  stat: statMock,
  unlink: unlinkMock,
  writeFile: writeFileMock,
}));

describe("writeFileAtomically permissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    openMock.mockResolvedValue({
      writeFile: handleWriteFileMock,
      chmod: handleChmodMock,
      close: handleCloseMock,
    });
    statMock.mockResolvedValue({ mode: 0o100600, nlink: 1 });
    lstatMock.mockResolvedValue({ isSymbolicLink: () => false, ino: 1 });
  });

  it("opens a secure temp file (wx, 0o600), writes, chmods to target mode, renames", async () => {
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await writeFileAtomically("/tmp/secret.txt", "secret\n");
    expect(openMock).toHaveBeenCalledWith(expect.stringMatching(/\.tmp-/), "wx", 0o600);
    expect(handleWriteFileMock).toHaveBeenCalledWith("secret\n", "utf-8");
    expect(handleChmodMock).toHaveBeenCalledWith(0o600);
    expect(handleCloseMock).toHaveBeenCalled();
    expect(renameMock).toHaveBeenCalled();
    // hard-link in-place path must NOT be taken for nlink === 1
    expect(writeFileMock).not.toHaveBeenCalled();
  });

  it("best-effort unlinks the temp file when rename fails", async () => {
    renameMock.mockRejectedValueOnce(Object.assign(new Error("EXDEV"), { code: "EXDEV" }));
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await expect(writeFileAtomically("/tmp/secret.txt", "secret\n")).rejects.toMatchObject({ code: "EXDEV" });
    expect(unlinkMock).toHaveBeenCalledWith(expect.stringMatching(/\.tmp-/));
  });
});

// Drives and races the windows job hasn't got; the real renames are in tests/pi-host-windows-paths.test.ts.
describe("writeFileAtomically on Windows", () => {
  const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
  const drive = resolve("/drive");
  const inodes = (inodeOf: (path: string) => number) =>
    lstatMock.mockImplementation(async (path) => ({ isSymbolicLink: () => false, ino: inodeOf(path) }));
  beforeEach(() => {
    vi.clearAllMocks();
    inodes(() => 1);
    Object.defineProperty(process, "platform", { ...platform, value: "win32" });
  });
  afterEach(() => { Object.defineProperty(process, "platform", platform); });

  it("keeps the folder typed on a mapped drive, whose real path is the share's", async () => {
    realpathMock.mockResolvedValueOnce("/server/share/secret.txt");
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await writeFileAtomically(join(drive, "SECRET.TXT"), "secret\n");
    expect(renameMock).toHaveBeenCalledWith(expect.stringContaining(join(drive, ".tmp-")), join(drive, "secret.txt"));
  });

  it("writes under the name typed on a drive that gives no real path", async () => {
    realpathMock.mockRejectedValueOnce(Object.assign(new Error("EISDIR"), { code: "EISDIR" }));
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await writeFileAtomically(join(drive, "SECRET.TXT"), "secret\n");
    expect(renameMock).toHaveBeenCalledWith(expect.stringContaining(join(drive, ".tmp-")), join(drive, "SECRET.TXT"));
  });

  it.each([
    ["another file", 2],
    ["the file itself, moved there", 1],
  ])("leaves b.ts alone, %s, when a link to a b.ts elsewhere appears at a.ts mid-write", async (_label, inodeOfB) => {
    realpathMock.mockImplementationOnce(async () => {
      inodes((path) => (path === join(drive, "b.ts") ? inodeOfB : 3));
      return "/elsewhere/b.ts";
    });
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await writeFileAtomically(join(drive, "a.ts"), "secret\n");
    expect(renameMock).toHaveBeenCalledWith(expect.stringContaining(join(drive, ".tmp-")), join(drive, "a.ts"));
  });
});
