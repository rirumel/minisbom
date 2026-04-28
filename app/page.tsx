"use client";

import { useState, useCallback, useRef, DragEvent, ChangeEvent } from "react";
import { useRouter } from "next/navigation";

// ── Types ─────────────────────────────────────────────────────────────────────
type Lang = "en" | "de";
type Theme = "light" | "dark";
type InputTab = "paste" | "upload";

// ── i18n ──────────────────────────────────────────────────────────────────────
const T = {
  en: {
    badge: "Open Source · Free · No Registration",
    headline: "Dependency Vulnerability\nScanner",
    sub: "Detect known CVEs across all dependencies in seconds — with AI-powered remediation guidance per vulnerability.",
    tabPaste: "Paste Content",
    tabUpload: "Upload File",
    pasteLabel: "Paste package.json or requirements.txt",
    pastePlaceholder: `{\n  "dependencies": {\n    "lodash": "4.17.20",\n    "axios": "0.21.1"\n  }\n}`,
    exampleBtn: "Load example",
    dropTitle: "Drop your file here",
    dropSub: "Supports package.json and requirements.txt",
    dropOr: "or",
    browseBtn: "Browse file",
    fileLoaded: "File loaded",
    fileRemove: "Remove",
    scanBtn: "Run Security Scan",
    scanning: "Scanning…",
    errorEmpty: "Please paste content or upload a file before scanning.",
    errorParse: "Could not parse file. Please check the format.",
    errorNoDeps: "No dependencies found in the provided file.",
    errorFileType: "Only package.json and requirements.txt files are supported.",
    tip: "Your data never leaves your browser until the scan is triggered. No accounts. No tracking.",
    featScan: "CVE Detection",
    featScanDesc: "Real-time lookup via OSV.dev database",
    featAI: "AI Remediation",
    featAIDesc: "Claude-powered fix guidance per vulnerability",
    featAudit: "Audit Export",
    featAuditDesc: "Download full report as JSON",
    featCRA: "CRA-Aware",
    featCRADesc: "Aligned with Cyber Resilience Act requirements",
  },
  de: {
    badge: "Open Source · Kostenlos · Keine Registrierung",
    headline: "Abhängigkeits-\nSchwachstellenscanner",
    sub: "Erkennen Sie bekannte CVEs in allen Abhängigkeiten in Sekunden — mit KI-gestützter Behebungsanleitung je Schwachstelle.",
    tabPaste: "Inhalt einfügen",
    tabUpload: "Datei hochladen",
    pasteLabel: "package.json oder requirements.txt einfügen",
    pastePlaceholder: `{\n  "dependencies": {\n    "lodash": "4.17.20",\n    "axios": "0.21.1"\n  }\n}`,
    exampleBtn: "Beispiel laden",
    dropTitle: "Datei hier ablegen",
    dropSub: "Unterstützt package.json und requirements.txt",
    dropOr: "oder",
    browseBtn: "Datei auswählen",
    fileLoaded: "Datei geladen",
    fileRemove: "Entfernen",
    scanBtn: "Sicherheitsscan starten",
    scanning: "Wird gescannt…",
    errorEmpty: "Bitte Inhalt einfügen oder Datei hochladen.",
    errorParse: "Datei konnte nicht geparst werden. Bitte Format prüfen.",
    errorNoDeps: "Keine Abhängigkeiten in der Datei gefunden.",
    errorFileType: "Nur package.json und requirements.txt werden unterstützt.",
    tip: "Ihre Daten verlassen den Browser erst beim Scan. Keine Konten. Kein Tracking.",
    featScan: "CVE-Erkennung",
    featScanDesc: "Echtzeit-Abfrage über OSV.dev-Datenbank",
    featAI: "KI-Behebung",
    featAIDesc: "Claude-gestützte Lösungshinweise je Schwachstelle",
    featAudit: "Audit-Export",
    featAuditDesc: "Vollständigen Bericht als JSON herunterladen",
    featCRA: "CRA-konform",
    featCRADesc: "Ausgerichtet an den Anforderungen des Cyber Resilience Act",
  },
};

const EXAMPLE_PKG = JSON.stringify(
  {
    name: "example-project",
    version: "1.0.0",
    dependencies: {
      lodash: "4.17.20",
      axios: "0.21.1",
      express: "4.17.1",
      "node-fetch": "2.6.1",
      minimist: "1.2.5",
    },
    devDependencies: { webpack: "4.44.0", "js-yaml": "3.13.1" },
  },
  null,
  2
);

// ── Parsers ───────────────────────────────────────────────────────────────────
function parsePackageJson(raw: string): Record<string, string> {
  const parsed = JSON.parse(raw);
  return {
    ...(parsed.dependencies || {}),
    ...(parsed.devDependencies || {}),
  };
}

function parseRequirementsTxt(raw: string): Record<string, string> {
  const deps: Record<string, string> = {};
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("-")) continue;
    const match = trimmed.match(/^([A-Za-z0-9_\-\.]+)\s*[=><!~^]*\s*([^\s,;]*)/);
    if (match) deps[match[1]] = match[2] || "*";
  }
  return deps;
}

// ── Icons ─────────────────────────────────────────────────────────────────────
const IconSun = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </svg>
);
const IconMoon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);
const IconShield = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);
const IconScan = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
    <line x1="7" y1="12" x2="17" y2="12" />
  </svg>
);
const IconBrain = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.66Z" />
    <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.66Z" />
  </svg>
);
const IconDownload = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);
const IconFlag = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
    <line x1="4" y1="22" x2="4" y2="15" />
  </svg>
);
const IconUpload = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);
const IconFile = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);
const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

// ── Main ──────────────────────────────────────────────────────────────────────
export default function Home() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [lang, setLang] = useState<Lang>("en");
  const [theme, setTheme] = useState<Theme>("light");
  const [tab, setTab] = useState<InputTab>("paste");
  const [pasteValue, setPasteValue] = useState("");
  const [uploadedFile, setUploadedFile] = useState<{ name: string; content: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const t = T[lang];
  const isDark = theme === "dark";

  // ── CSS vars ─────────────────────────────────────────────────────────────────
  const cssVars = isDark
    ? {
        "--bg": "#0f1117", "--bg2": "#171b24", "--bg3": "#1e2330",
        "--border": "#2a3040", "--text": "#e8eaf0", "--text2": "#8b92a5",
        "--accent": "#3b7dd8", "--accent-dim": "rgba(59,125,216,0.12)",
        "--card-bg": "#171b24", "--badge-bg": "rgba(59,125,216,0.15)",
        "--badge-text": "#7aaff0", "--error": "#e05c5c",
        "--drop-bg": "#1a2035",
      }
    : {
        "--bg": "#f4f5f7", "--bg2": "#ffffff", "--bg3": "#eceef2",
        "--border": "#d4d8e1", "--text": "#1a1d26", "--text2": "#5a6175",
        "--accent": "#1e5bb5", "--accent-dim": "rgba(30,91,181,0.08)",
        "--badge-bg": "rgba(30,91,181,0.08)", "--badge-text": "#1e5bb5",
        "--card-bg": "#ffffff", "--error": "#c0392b",
        "--drop-bg": "#f8f9fc",
      };

  // ── File handling ─────────────────────────────────────────────────────────────
  const isValidFile = (name: string) => name.endsWith(".json") || name.endsWith(".txt");

  const readFile = useCallback((file: File) => {
    if (!isValidFile(file.name)) { setError(t.errorFileType); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadedFile({ name: file.name, content: e.target?.result as string });
      setError("");
    };
    reader.readAsText(file);
  }, [t]);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) readFile(file);
  }, [readFile]);

  const handleBrowse = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
  };

  const removeFile = () => {
    setUploadedFile(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ── Scan ──────────────────────────────────────────────────────────────────────
  const handleScan = useCallback(async () => {
    setError("");
    const raw = tab === "paste" ? pasteValue.trim() : uploadedFile?.content?.trim() ?? "";
    const fileName = tab === "upload" ? (uploadedFile?.name ?? "package.json") : "package.json";

    if (!raw) { setError(t.errorEmpty); return; }

    let deps: Record<string, string> = {};
    try {
      deps = fileName.endsWith(".txt") ? parseRequirementsTxt(raw) : parsePackageJson(raw);
    } catch {
      setError(t.errorParse);
      return;
    }

    if (Object.keys(deps).length === 0) { setError(t.errorNoDeps); return; }

    const ecosystem = fileName.endsWith(".txt") ? "PyPI" : "npm";
    sessionStorage.setItem("minisbom_deps", JSON.stringify(deps));
    sessionStorage.setItem("minisbom_ecosystem", ecosystem);
    sessionStorage.setItem("minisbom_lang", lang);
    sessionStorage.setItem("minisbom_theme", theme);

    setLoading(true);
    router.push("/dashboard");
  }, [tab, pasteValue, uploadedFile, t, lang, theme, router]);

  const features = [
    { icon: <IconScan />, title: t.featScan, desc: t.featScanDesc },
    { icon: <IconBrain />, title: t.featAI, desc: t.featAIDesc },
    { icon: <IconDownload />, title: t.featAudit, desc: t.featAuditDesc },
    { icon: <IconFlag />, title: t.featCRA, desc: t.featCRADesc },
  ];

  return (
    <div style={{ ...cssVars as React.CSSProperties, minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)", color: "var(--text)", fontFamily: "'IBM Plex Sans', sans-serif", transition: "background 0.2s, color 0.2s" }}>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        ::selection { background: var(--accent); color: #fff; }
        textarea { resize: vertical; }
        textarea:focus { outline: none; }
        button { cursor: pointer; font-family: inherit; }
        input[type="file"] { display: none; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header style={{ borderBottom: "1px solid var(--border)", background: "var(--bg2)", padding: "0 2rem", display: "flex", alignItems: "center", justifyContent: "space-between", height: "56px", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ color: "var(--accent)" }}><IconShield /></div>
          <span style={{ fontWeight: 600, fontSize: "15px", letterSpacing: "0.01em" }}>MiniSBOM</span>
          <span style={{ fontSize: "11px", color: "var(--text2)", background: "var(--bg3)", border: "1px solid var(--border)", padding: "2px 8px", borderRadius: "2px", fontFamily: "'IBM Plex Mono', monospace" }}>v0.1.0</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button onClick={() => setLang(l => l === "en" ? "de" : "en")} style={{ background: "var(--bg3)", border: "1px solid var(--border)", color: "var(--text)", padding: "5px 12px", fontSize: "12px", fontWeight: 500, letterSpacing: "0.05em", borderRadius: "2px" }}>
            {lang === "en" ? "DE" : "EN"}
          </button>
          <button onClick={() => setTheme(th => th === "light" ? "dark" : "light")} style={{ display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg3)", border: "1px solid var(--border)", color: "var(--text)", padding: "7px", borderRadius: "2px" }}>
            {isDark ? <IconSun /> : <IconMoon />}
          </button>
        </div>
      </header>

      {/* ── Main ───────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <main style={{ width: "100%", maxWidth: "820px", margin: "0 auto", padding: "4rem 2rem 6rem" }}>

          {/* Badge */}
          <div style={{ display: "inline-flex", background: "var(--badge-bg)", color: "var(--badge-text)", border: "1px solid var(--accent)", borderRadius: "2px", padding: "4px 12px", fontSize: "11px", fontWeight: 500, letterSpacing: "0.06em", marginBottom: "2rem", fontFamily: "'IBM Plex Mono', monospace" }}>
            {t.badge}
          </div>

          {/* Headline */}
          <h1 style={{ fontSize: "clamp(1.9rem, 5vw, 3.1rem)", fontWeight: 300, lineHeight: 1.15, letterSpacing: "-0.02em", marginBottom: "1.25rem" }}>
            {t.headline.split("\n")[0]}<br />
            <span style={{ fontWeight: 600, color: "var(--accent)" }}>{t.headline.split("\n")[1]}</span>
          </h1>

          {/* Sub */}
          <p style={{ fontSize: "15px", color: "var(--text2)", lineHeight: 1.7, maxWidth: "560px", marginBottom: "3rem", fontWeight: 300 }}>
            {t.sub}
          </p>

          {/* ── Input Card ─────────────────────────────────────────────── */}
          <div style={{ background: "var(--card-bg)", border: "1px solid var(--border)", borderRadius: "4px", overflow: "hidden", marginBottom: "1rem" }}>

            {/* Tab bar */}
            <div style={{ display: "flex", borderBottom: "1px solid var(--border)", background: "var(--bg3)" }}>
              {(["paste", "upload"] as InputTab[]).map((tabId) => {
                const active = tab === tabId;
                return (
                  <button
                    key={tabId}
                    onClick={() => { setTab(tabId); setError(""); }}
                    style={{
                      padding: "11px 20px",
                      fontSize: "12px",
                      fontWeight: active ? 600 : 400,
                      color: active ? "var(--accent)" : "var(--text2)",
                      background: active ? "var(--card-bg)" : "transparent",
                      border: "none",
                      borderBottom: active ? "2px solid var(--accent)" : "2px solid transparent",
                      letterSpacing: "0.03em",
                      transition: "all 0.15s",
                    }}
                  >
                    {tabId === "paste" ? t.tabPaste : t.tabUpload}
                  </button>
                );
              })}
              {/* Example button — only visible on paste tab */}
              {tab === "paste" && (
                <button
                  onClick={() => { setPasteValue(EXAMPLE_PKG); setError(""); }}
                  style={{ marginLeft: "auto", marginRight: "14px", fontSize: "11px", color: "var(--accent)", background: "none", border: "none", fontWeight: 500 }}
                >
                  {t.exampleBtn}
                </button>
              )}
            </div>

            {/* ── Paste Tab ── */}
            {tab === "paste" && (
              <div style={{ animation: "fadeIn 0.2s ease" }}>
                <div style={{ padding: "10px 16px 6px", borderBottom: "1px solid var(--border)" }}>
                  <span style={{ fontSize: "11px", color: "var(--text2)", fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "0.04em" }}>
                    {t.pasteLabel}
                  </span>
                </div>
                <textarea
                  value={pasteValue}
                  onChange={(e) => { setPasteValue(e.target.value); setError(""); }}
                  placeholder={t.pastePlaceholder}
                  rows={11}
                  style={{ width: "100%", padding: "16px", background: "var(--card-bg)", color: "var(--text)", border: "none", fontSize: "13px", fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.65, display: "block" }}
                />
              </div>
            )}

            {/* ── Upload Tab ── */}
            {tab === "upload" && (
              <div style={{ padding: "24px", animation: "fadeIn 0.2s ease" }}>
                {!uploadedFile ? (
                  /* Drop zone */
                  <div
                    onDrop={handleDrop}
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      border: `2px dashed ${isDragging ? "var(--accent)" : "var(--border)"}`,
                      borderRadius: "4px",
                      background: isDragging ? "var(--accent-dim)" : "var(--drop-bg)",
                      padding: "3rem 2rem",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "12px",
                      textAlign: "center",
                      cursor: "pointer",
                      transition: "all 0.15s",
                    }}
                  >
                    <div style={{ color: isDragging ? "var(--accent)" : "var(--text2)", opacity: isDragging ? 1 : 0.45, transition: "all 0.15s" }}>
                      <IconUpload />
                    </div>
                    <div>
                      <p style={{ fontSize: "14px", fontWeight: 500, marginBottom: "4px" }}>{t.dropTitle}</p>
                      <p style={{ fontSize: "12px", color: "var(--text2)" }}>{t.dropSub}</p>
                    </div>
                    {/* Divider */}
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", width: "100%", maxWidth: "240px" }}>
                      <div style={{ flex: 1, height: "1px", background: "var(--border)" }} />
                      <span style={{ fontSize: "11px", color: "var(--text2)" }}>{t.dropOr}</span>
                      <div style={{ flex: 1, height: "1px", background: "var(--border)" }} />
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                      style={{ padding: "8px 20px", background: "var(--bg3)", border: "1px solid var(--border)", color: "var(--text)", fontSize: "12px", fontWeight: 500, borderRadius: "2px", letterSpacing: "0.03em" }}
                    >
                      {t.browseBtn}
                    </button>
                    <input ref={fileInputRef} type="file" accept=".json,.txt" onChange={handleBrowse} />
                  </div>
                ) : (
                  /* File loaded row */
                  <div style={{ border: "1px solid var(--border)", borderRadius: "4px", padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--drop-bg)", animation: "fadeIn 0.2s ease" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div style={{ width: "36px", height: "36px", borderRadius: "4px", background: "var(--accent-dim)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--accent)" }}>
                        <IconFile />
                      </div>
                      <div>
                        <p style={{ fontSize: "13px", fontWeight: 500, fontFamily: "'IBM Plex Mono', monospace" }}>{uploadedFile.name}</p>
                        <p style={{ fontSize: "11px", color: "var(--text2)", marginTop: "2px" }}>
                          {t.fileLoaded} · {uploadedFile.content.length.toLocaleString()} chars
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={removeFile}
                      style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "var(--text2)", background: "none", border: "none", padding: "4px" }}
                    >
                      <IconX /> {t.fileRemove}
                    </button>
                  </div>
                )}

                {/* Format hint */}
                <p style={{ fontSize: "11px", color: "var(--text2)", marginTop: "12px", fontFamily: "'IBM Plex Mono', monospace" }}>
                  ↳ package.json (npm) &nbsp;·&nbsp; requirements.txt (PyPI)
                </p>
              </div>
            )}
          </div>

          {/* Error */}
          {error && (
            <p style={{ fontSize: "13px", color: "var(--error)", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "6px", animation: "fadeIn 0.2s ease" }}>
              <span>⚠</span> {error}
            </p>
          )}

          {/* Scan button */}
          <button
            onClick={handleScan}
            disabled={loading}
            style={{ width: "100%", padding: "13px", background: loading ? "var(--text2)" : "var(--accent)", color: "#fff", border: "none", fontSize: "14px", fontWeight: 500, letterSpacing: "0.04em", borderRadius: "2px", transition: "background 0.15s", marginBottom: "1rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
          >
            {loading
              ? <><span style={{ display: "inline-block", width: "13px", height: "13px", border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} /> {t.scanning}</>
              : <><IconScan /> {t.scanBtn}</>
            }
          </button>

          {/* Privacy tip */}
          <p style={{ fontSize: "12px", color: "var(--text2)", textAlign: "center", marginBottom: "4rem" }}>
            🔒 {t.tip}
          </p>

          {/* ── Feature grid ────────────────────────────────────────────── */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "1px", background: "var(--border)", border: "1px solid var(--border)", borderRadius: "4px", overflow: "hidden" }}>
            {features.map((f) => (
              <div key={f.title} style={{ background: "var(--card-bg)", padding: "1.4rem", display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ color: "var(--accent)" }}>{f.icon}</div>
                <div>
                  <p style={{ fontSize: "13px", fontWeight: 600, marginBottom: "4px" }}>{f.title}</p>
                  <p style={{ fontSize: "12px", color: "var(--text2)", lineHeight: 1.5 }}>{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>

      {/* ── Footer ─────────────────────────────────────────────────────── */}
      <footer style={{ borderTop: "1px solid var(--border)", padding: "1.25rem 2rem", display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--bg2)" }}>
        <span style={{ fontSize: "12px", color: "var(--text2)", fontFamily: "'IBM Plex Mono', monospace" }}>©2026 MiniSBOM. All rights reserved</span>
        <span style={{ fontSize: "12px", color: "var(--text2)" }}>
          {lang === "en" ? "Aligned with" : "Ausgerichtet an"}{" "}
          <span style={{ color: "var(--accent)", fontWeight: 500 }}>Cyber Resilience Act 2027</span>
        </span>
      </footer>
    </div>
  );
}