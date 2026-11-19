import { config } from "../config";
import { runCommand } from "../ffmpeg";
import { SKILLS } from "./registry";

/**
 * Capability check: does the FFmpeg on this machine have what each skill needs?
 * "unknown" is not "missing": if a listing can't be read, the skills that depend on it are reported as unknown
 * instead of being quietly marked available or broken.
 */
export type Capability = "available" | "missing" | "unknown";

export interface SkillHealth {
  id: string;
  capability: Capability;
  missing: string[];
}

export interface DoctorReport {
  ffmpeg: string | null;
  filters: number | null;
  encoders: number | null;
  skills: SkillHealth[];
}

/** Names from `ffmpeg -filters` / `-encoders`. Rows are recognised by shape, so both the 6.x and 8.x layouts parse. */
async function listing(flag: "-filters" | "-encoders"): Promise<Set<string> | null> {
  try {
    const { stdout } = await runCommand(config.ffmpeg, ["-hide_banner", flag], { timeoutMs: 10_000 });
    const names = new Set<string>();
    for (const line of stdout.split(/\r?\n/)) {
      const m = flag === "-filters" ? line.match(/^\s*[A-Z.]{2,3}\s+(\S+)\s+\S+->\S+/) : line.match(/^\s*[VAS][A-Z.]{5}\s+(\S+)/);
      if (m) names.add(m[1]!);
    }
    return names.size > 20 ? names : null;
  } catch {
    return null;
  }
}

export async function doctor(): Promise<DoctorReport> {
  const [filters, encoders, version] = await Promise.all([
    listing("-filters"),
    listing("-encoders"),
    runCommand(config.ffmpeg, ["-version"], { timeoutMs: 10_000 })
      .then((r) => r.stdout.split(/\r?\n/)[0]?.replace(/^ffmpeg version\s+/, "").split(" ")[0] ?? null)
      .catch(() => null),
  ]);
  const skills = SKILLS.filter((s) => s.status === "live").map<SkillHealth>((s) => {
    const needF = s.dependencies.filters ?? [];
    const needE = s.dependencies.encoders ?? [];
    if ((needF.length && !filters) || (needE.length && !encoders)) return { id: s.id, capability: "unknown", missing: [] };
    const missing = [...needF.filter((f) => !filters!.has(f)), ...needE.filter((e) => !encoders!.has(e))];
    return { id: s.id, capability: missing.length ? "missing" : "available", missing };
  });
  return { ffmpeg: version, filters: filters?.size ?? null, encoders: encoders?.size ?? null, skills };
}
