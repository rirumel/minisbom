import { describe, it, expect } from "vitest";
import { SEVERITY_CONFIG } from "../../lib/types";

// ── Inline severity helpers (same logic as in route.ts) ───────────────────────

type SeverityLevel = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN";

function cvssScoreToLevel(score: number): SeverityLevel {
  if (score >= 9.0) return "CRITICAL";
  if (score >= 7.0) return "HIGH";
  if (score >= 4.0) return "MEDIUM";
  if (score > 0)    return "LOW";
  return "UNKNOWN";
}

function extractSeverity(vuln: Record<string, unknown>): { level: SeverityLevel; score: number | null } {
  const dbSpec = vuln.database_specific as Record<string, unknown> | undefined;
  if (dbSpec?.severity && typeof dbSpec.severity === "string") {
    const s = (dbSpec.severity as string).toUpperCase();
    if (["CRITICAL", "HIGH", "MEDIUM", "LOW"].includes(s)) {
      return { level: s as SeverityLevel, score: null };
    }
  }
  const severityArr = vuln.severity as Array<Record<string, string>> | undefined;
  if (Array.isArray(severityArr) && severityArr.length > 0) {
    for (const entry of severityArr) {
      const numeric = parseFloat(entry.score ?? "");
      if (!isNaN(numeric) && numeric >= 0 && numeric <= 10) {
        return { level: cvssScoreToLevel(numeric), score: numeric };
      }
    }
  }
  return { level: "UNKNOWN", score: null };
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

// ── cvssScoreToLevel ──────────────────────────────────────────────────────────
describe("cvssScoreToLevel", () => {
  it("maps 9.0+ to CRITICAL", () => {
    expect(cvssScoreToLevel(9.0)).toBe("CRITICAL");
    expect(cvssScoreToLevel(10.0)).toBe("CRITICAL");
    expect(cvssScoreToLevel(9.8)).toBe("CRITICAL");
  });

  it("maps 7.0–8.9 to HIGH", () => {
    expect(cvssScoreToLevel(7.0)).toBe("HIGH");
    expect(cvssScoreToLevel(8.9)).toBe("HIGH");
  });

  it("maps 4.0–6.9 to MEDIUM", () => {
    expect(cvssScoreToLevel(4.0)).toBe("MEDIUM");
    expect(cvssScoreToLevel(6.9)).toBe("MEDIUM");
  });

  it("maps 0.1–3.9 to LOW", () => {
    expect(cvssScoreToLevel(0.1)).toBe("LOW");
    expect(cvssScoreToLevel(3.9)).toBe("LOW");
  });

  it("maps exactly 0 to UNKNOWN", () => {
    expect(cvssScoreToLevel(0)).toBe("UNKNOWN");
  });
});

// ── extractSeverity ───────────────────────────────────────────────────────────
describe("extractSeverity", () => {
  it("reads severity from database_specific field", () => {
    const vuln = { database_specific: { severity: "HIGH" } };
    const result = extractSeverity(vuln);
    expect(result.level).toBe("HIGH");
    expect(result.score).toBeNull();
  });

  it("is case-insensitive for database_specific severity", () => {
    const vuln = { database_specific: { severity: "critical" } };
    expect(extractSeverity(vuln).level).toBe("CRITICAL");
  });

  it("falls back to severity array with numeric score", () => {
    const vuln = {
      severity: [{ type: "CVSS_V3", score: "9.8" }],
    };
    const result = extractSeverity(vuln);
    expect(result.level).toBe("CRITICAL");
    expect(result.score).toBe(9.8);
  });

  it("returns UNKNOWN when no severity info present", () => {
    const result = extractSeverity({});
    expect(result.level).toBe("UNKNOWN");
    expect(result.score).toBeNull();
  });

  it("returns UNKNOWN for empty severity array", () => {
    const result = extractSeverity({ severity: [] });
    expect(result.level).toBe("UNKNOWN");
  });

  it("ignores invalid database_specific values", () => {
    const vuln = {
      database_specific: { severity: "EXTREME" }, // not a valid level
      severity: [{ score: "7.5" }],
    };
    const result = extractSeverity(vuln);
    // Falls through to severity array
    expect(result.level).toBe("HIGH");
  });
});

// ── extractFixedVersion ───────────────────────────────────────────────────────
describe("extractFixedVersion", () => {
  it("extracts fixed version from nested OSV structure", () => {
    const vuln = {
      affected: [{
        ranges: [{
          type: "ECOSYSTEM",
          events: [{ introduced: "0" }, { fixed: "4.17.21" }],
        }],
      }],
    };
    expect(extractFixedVersion(vuln)).toBe("4.17.21");
  });

  it("returns null when no affected array", () => {
    expect(extractFixedVersion({})).toBeNull();
  });

  it("returns null when no fix event exists", () => {
    const vuln = {
      affected: [{
        ranges: [{
          events: [{ introduced: "0" }],
        }],
      }],
    };
    expect(extractFixedVersion(vuln)).toBeNull();
  });

  it("returns null when ranges is empty", () => {
    const vuln = { affected: [{ ranges: [] }] };
    expect(extractFixedVersion(vuln)).toBeNull();
  });
});

// ── SEVERITY_CONFIG ───────────────────────────────────────────────────────────
describe("SEVERITY_CONFIG", () => {
  const levels = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"] as const;

  it("has entries for all severity levels", () => {
    for (const level of levels) {
      expect(SEVERITY_CONFIG).toHaveProperty(level);
    }
  });

  it("each entry has required display fields", () => {
    for (const level of levels) {
      const cfg = SEVERITY_CONFIG[level];
      expect(cfg).toHaveProperty("color");
      expect(cfg).toHaveProperty("bg");
      expect(cfg).toHaveProperty("border");
      expect(cfg).toHaveProperty("label_en");
      expect(cfg).toHaveProperty("label_de");
    }
  });

  it("CRITICAL has the most urgent color (red family)", () => {
    expect(SEVERITY_CONFIG.CRITICAL.color).toContain("#b9");
  });
});