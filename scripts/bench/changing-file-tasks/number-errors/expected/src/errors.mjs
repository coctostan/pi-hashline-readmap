/** Every error the client can report. A code never changes, and is never used again once its error is gone. */
export const ERRORS = [
  { code: "E028", name: "AccountSuspended", message: "The account is suspended." },
  { code: "E023", name: "ArchiveCorrupt", message: "The archive is damaged." },
  { code: "E024", name: "ArchiveEncrypted", message: "The archive needs a password." },
  { code: "E011", name: "BadResponse", message: "The server sent a response that could not be read." },
  { code: "E016", name: "ChecksumMismatch", message: "The file changed while it was being uploaded." },
  { code: "E002", name: "ConfigInvalid", message: "The configuration file is not valid JSON." },
  { code: "E001", name: "ConfigMissing", message: "No configuration file was found." },
  { code: "E017", name: "DiskFull", message: "There is no space left on the disk." },
  { code: "E007", name: "DnsFailed", message: "The host name could not be resolved." },
  { code: "E019", name: "FileLocked", message: "The file is open in another program." },
  { code: "E018", name: "FileMissing", message: "The file does not exist." },
  { code: "E033", name: "LockTimeout", message: "Another process holds the lock." },
  { code: "E006", name: "NetworkDown", message: "The network is unreachable." },
  { code: "E022", name: "PathTooLong", message: "The path is longer than the system allows." },
  { code: "E020", name: "PermissionDenied", message: "The file cannot be read by this user." },
  { code: "E030", name: "ProjectArchived", message: "The project is archived and cannot change." },
  { code: "E029", name: "ProjectMissing", message: "The project does not exist." },
  { code: "E027", name: "QuotaExceeded", message: "The account has no storage left." },
  { code: "E009", name: "RateLimited", message: "Too many requests were sent." },
  { code: "E008", name: "RequestTimeout", message: "The server did not answer in time." },
  { code: "E010", name: "ServerBusy", message: "The server is over capacity." },
  { code: "E003", name: "TokenExpired", message: "The access token has expired." },
  { code: "E004", name: "TokenRejected", message: "The server rejected the access token." },
  { code: "E015", name: "UploadCancelled", message: "The upload was cancelled." },
  { code: "E014", name: "UploadTooLarge", message: "The upload is larger than the server allows." },
  { code: "E026", name: "VersionConflict", message: "Someone else changed the file first." },
  { code: "E025", name: "VersionTooOld", message: "This version is no longer supported." },
];

/** The codes of errors worth another try. */
export const RETRYABLE = [
  "E006",
  "E007",
  "E008",
  "E009",
  "E010",
  "E019",
  "E033",
];

/** The codes of errors only the user can fix. */
export const NEEDS_USER = [
  "E001",
  "E002",
  "E003",
  "E017",
  "E024",
  "E025",
  "E027",
];

export function describeError(code) {
  const error = ERRORS.find((candidate) => candidate.code === code);
  return error ? `${error.name}: ${error.message}` : `Unknown error ${code}`;
}
