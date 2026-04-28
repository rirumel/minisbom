// ── Shared types — used by both API routes and client components ──────────────

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN";
export type Lang = "en" | "de";
export type Theme = "light" | "dark";

export interface OsvVulnerability {
  id: string;
  summary: string;
  severity: Severity;
  cvss_score: number | null;
  fixed_version: string | null;
  references: string[];
  published: string;
}

export interface PackageResult {
  name: string;
  version: string;
  ecosystem: string;
  vulnerabilities: OsvVulnerability[];
}

export interface ScanResponse {
  scanned_at: string;
  total_packages: number;
  vulnerable_packages: number;
  total_vulnerabilities: number;
  severity_counts: {
    CRITICAL: number;
    HIGH: number;
    MEDIUM: number;
    LOW: number;
    UNKNOWN: number;
  };
  results: PackageResult[];
}

// ── Severity display config ───────────────────────────────────────────────────
export const SEVERITY_CONFIG: Record<
  Severity,
  { color: string; bg: string; border: string; label_en: string; label_de: string }
> = {
  CRITICAL: {
    color: "#b91c1c",
    bg: "rgba(185,28,28,0.08)",
    border: "rgba(185,28,28,0.25)",
    label_en: "Critical",
    label_de: "Kritisch",
  },
  HIGH: {
    color: "#c2410c",
    bg: "rgba(194,65,12,0.08)",
    border: "rgba(194,65,12,0.25)",
    label_en: "High",
    label_de: "Hoch",
  },
  MEDIUM: {
    color: "#b45309",
    bg: "rgba(180,83,9,0.08)",
    border: "rgba(180,83,9,0.25)",
    label_en: "Medium",
    label_de: "Mittel",
  },
  LOW: {
    color: "#15803d",
    bg: "rgba(21,128,61,0.08)",
    border: "rgba(21,128,61,0.25)",
    label_en: "Low",
    label_de: "Niedrig",
  },
  UNKNOWN: {
    color: "#6b7280",
    bg: "rgba(107,114,128,0.08)",
    border: "rgba(107,114,128,0.2)",
    label_en: "Unknown",
    label_de: "Unbekannt",
  },
};