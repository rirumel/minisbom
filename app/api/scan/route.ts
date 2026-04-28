import { NextRequest, NextResponse } from "next/server";
import type { OsvVulnerability, PackageResult, ScanResponse } from "@/lib/types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractSeverity(vuln: Record<string, unknown>): { level: OsvVulnerability["severity"]; score: number | null } {
  const dbSpec = vuln.database_specific as Record<string, unknown> | undefined;
  if (dbSpec?.severity && typeof dbSpec.severity === "string") {
    const s = (dbSpec.severity as string).toUpperCase();
    if (["CRITICAL", "HIGH", "MEDIUM", "LOW"].includes(s)) {
      return { level: s as OsvVulnerability["severity"], score: null };
    }
  }

  const severityArr = vuln.severity as Array<Record<string, string>> | undefined;
  if (Array.isArray(severityArr) && severityArr.length > 0) {
    for (const entry of severityArr) {
      const score = parseCvssScore(entry.score ?? "");
      if (score !== null) {
        return { level: cvssScoreToLevel(score), score };
      }
    }
  }

  return { level: "UNKNOWN", score: null };
}

function parseCvssScore(score: string): number | null {
  const numeric = parseFloat(score);
  if (!isNaN(numeric) && numeric >= 0 && numeric <= 10) return numeric;
  return null;
}

function cvssScoreToLevel(score: number): OsvVulnerability["severity"] {
  if (score >= 9.0) return "CRITICAL";
  if (score >= 7.0) return "HIGH";
  if (score >= 4.0) return "MEDIUM";
  if (score > 0)    return "LOW";
  return "UNKNOWN";
}

function extractFixedVersion(vuln: Record<string, unknown>): string | null {
  const affected = vuln.affected as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(affected)) return null;
  for (const pkg of affected) {
    const ranges = pkg.ranges as Array<Record<string, unknown>> | undefined;
    if (!Array.isArray(ranges)) continue;
    for (const range of ranges) {
      const events = range.events as Array<Record<string, string>> | undefined;
      if (!Array.isArray(events)) continue;
      for (const event of events) {
        if (event.fixed) return event.fixed;
      }
    }
  }
  return null;
}

function extractReferences(vuln: Record<string, unknown>): string[] {
  const refs = vuln.references as Array<Record<string, string>> | undefined;
  if (!Array.isArray(refs)) return [];
  return refs.map((r) => r.url).filter(Boolean).slice(0, 3);
}

function cleanVersion(version: string): string {
  return version.replace(/^[\^~>=<!\s]+/, "").split(/\s/)[0] || version;
}

// ── Handler ───────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      packages: Array<{ name: string; version: string }>;
      ecosystem: string;
    };

    const { packages, ecosystem } = body;

    if (!Array.isArray(packages) || packages.length === 0) {
      return NextResponse.json({ error: "No packages provided" }, { status: 400 });
    }

    const BATCH_SIZE = 20;
    const results: PackageResult[] = [];

    for (let i = 0; i < packages.length; i += BATCH_SIZE) {
      const batch = packages.slice(i, i + BATCH_SIZE);

      const batchResults = await Promise.allSettled(
        batch.map(async ({ name, version }) => {
          const cleanedVersion = cleanVersion(version);

          const response = await fetch("https://api.osv.dev/v1/query", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              version: cleanedVersion,
              package: { name, ecosystem },
            }),
          });

          if (!response.ok) {
            return { name, version: cleanedVersion, ecosystem, vulnerabilities: [] } as PackageResult;
          }

          const data = await response.json() as { vulns?: Record<string, unknown>[] };
          const vulns = data.vulns ?? [];

          const vulnerabilities: OsvVulnerability[] = vulns.map((vuln) => {
            const { level, score } = extractSeverity(vuln);
            return {
              id: (vuln.id as string) ?? "UNKNOWN",
              summary: (vuln.summary as string) ?? "No summary available.",
              severity: level,
              cvss_score: score,
              fixed_version: extractFixedVersion(vuln),
              references: extractReferences(vuln),
              published: (vuln.published as string) ?? "",
            };
          });

          return { name, version: cleanedVersion, ecosystem, vulnerabilities } as PackageResult;
        })
      );

      for (const result of batchResults) {
        if (result.status === "fulfilled") results.push(result.value);
      }
    }

    // ── Summary ───────────────────────────────────────────────────────────────
    const severity_counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, UNKNOWN: 0 };
    let total_vulnerabilities = 0;
    let vulnerable_packages = 0;

    for (const pkg of results) {
      if (pkg.vulnerabilities.length > 0) vulnerable_packages++;
      for (const v of pkg.vulnerabilities) {
        total_vulnerabilities++;
        severity_counts[v.severity]++;
      }
    }

    const severityWeight = { CRITICAL: 5, HIGH: 4, MEDIUM: 3, LOW: 2, UNKNOWN: 1 };
    results.sort((a, b) => {
      const aMax = Math.max(0, ...a.vulnerabilities.map((v) => severityWeight[v.severity]));
      const bMax = Math.max(0, ...b.vulnerabilities.map((v) => severityWeight[v.severity]));
      return bMax - aMax;
    });

    const response: ScanResponse = {
      scanned_at: new Date().toISOString(),
      total_packages: results.length,
      vulnerable_packages,
      total_vulnerabilities,
      severity_counts,
      results,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("[/api/scan] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}