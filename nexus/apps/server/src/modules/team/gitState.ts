/** Liest aus dem Klon EINER Arbeitsumgebung nur Metadaten: geänderte Dateinamen (git diff --name-only gegen die Basis) und den letzten eigenen Commit. Nie Inhalte. */
import { git, repoDir, isCloned } from "../../lib/codeChannelGit.js";
import { normalizeFiles } from "./logic.js";

export type CloneState = { branch: string; files: string[]; lastCommit: string | null; lastCommitSubject: string | null; lastCommitAt: string | null };

export async function readCloneState(channelId: string, base: string): Promise<CloneState | null> {
  if (!isCloned(channelId)) return null;
  const dir = repoDir(channelId);
  const o = { cwd: dir, allowFail: true as const };
  const baseRef = `refs/remotes/origin/${base}`;
  const branch = (await git(["rev-parse", "--abbrev-ref", "HEAD"], o)).stdout.trim();
  const diff = (await git(["diff", "--name-only", "-z", "--no-renames", baseRef], o)).stdout.split("\0");
  const untracked = (await git(["ls-files", "--others", "--exclude-standard", "-z"], o)).stdout.split("\0");
  const ahead = Number((await git(["rev-list", "--count", `${baseRef}..HEAD`], o)).stdout.trim() || 0);
  let lastCommit: string | null = null, subject: string | null = null, at: string | null = null;
  if (ahead > 0) {
    const [sha, sub, date] = (await git(["log", "-1", "--format=%H%x1f%s%x1f%aI"], o)).stdout.trim().split("\x1f");
    lastCommit = sha || null; subject = (sub ?? "").slice(0, 200) || null; at = date || null;
  }
  return { branch, files: normalizeFiles([...diff, ...untracked].filter(Boolean)), lastCommit, lastCommitSubject: subject, lastCommitAt: at };
}

/** Prüft, ob ein Commit im Klon existiert, und gibt die volle Kennung zurück. */
export async function resolveCommit(channelId: string, sha: string): Promise<string | null> {
  if (!isCloned(channelId) || !/^[0-9a-f]{7,40}$/i.test(sha)) return null;
  const r = await git(["rev-parse", "--verify", "--quiet", `${sha}^{commit}`], { cwd: repoDir(channelId), allowFail: true });
  return r.code === 0 ? r.stdout.trim() : null;
}
