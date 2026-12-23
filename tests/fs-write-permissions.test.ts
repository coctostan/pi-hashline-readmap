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
const statMock = vi.fn(async () => ({ mode: 0o100600, nlink: 1, ino: 1 }));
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
    statMock.mockResolvedValue({ mode: 0o100600, nlink: 1, ino: 1 });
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

// Drives the windows job hasn't got; the real renames are in tests/pi-host-windows-paths.test.ts.
describe("writeFileAtomically on Windows", () => {
  const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(process, "platform", { ...platform, value: "win32" });
  });
  afterEach(() => { Object.defineProperty(process, "platform", platform); });

  it("keeps the folder typed on a mapped drive, whose real path is the share's", async () => {
    realpathMock.mockResolvedValueOnce("/server/share/secret.txt");
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await writeFileAtomically("/drive/SECRET.TXT", "secret\n");
    expect(renameMock).toHaveBeenCalledWith(expect.stringMatching(/^\/drive\/\.tmp-/), "/drive/secret.txt");
  });

  it("writes under the name typed on a drive that gives no real path", async () => {
    realpathMock.mockRejectedValueOnce(Object.assign(new Error("EISDIR"), { code: "EISDIR" }));
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await writeFileAtomically("/drive/SECRET.TXT", "secret\n");
    expect(renameMock).toHaveBeenCalledWith(expect.stringMatching(/^\/drive\/\.tmp-/), "/drive/SECRET.TXT");
  });

  it("leaves another file alone when a link to one of its name appears at the path mid-write", async () => {
    realpathMock.mockResolvedValueOnce("/elsewhere/b.ts");
    lstatMock.mockImplementation(async (path) => ({ isSymbolicLink: () => false, ino: path.endsWith("b.ts") ? 2 : 1 }));
    const { writeFileAtomically } = await import("../src/fs-write.js");
    await writeFileAtomically("/drive/a.ts", "secret\n");
    expect(renameMock).toHaveBeenCalledWith(expect.stringMatching(/\.tmp-/), expect.stringMatching(/a\.ts$/));
  });
});
