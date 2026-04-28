import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

// ── Types ─────────────────────────────────────────────────────────────────────
interface InsightRequest {
  package: string;
  version: string;
  vuln_id: string;
  summary: string;
  severity: string;
  fixed_version: string | null;
  lang: "en" | "de";
}

// ── Prompts ───────────────────────────────────────────────────────────────────
function buildPrompt(body: InsightRequest): string {
  if (body.lang === "de") {
    return `Du bist ein erfahrener Cybersecurity-Experte. Ein Dependency-Scan hat folgende Schwachstelle gefunden:

Paket: ${body.package}@${body.version}
CVE/ID: ${body.vuln_id}
Schweregrad: ${body.severity}
Zusammenfassung: ${body.summary}
Behoben in Version: ${body.fixed_version ?? "Kein Fix verfügbar"}

Antworte auf Deutsch, präzise und strukturiert mit genau diesem Format:

Was bedeutet das?
[2 Sätze: Was ist das konkrete Risiko für einen Entwickler oder eine Anwendung?]

Schritte zur Behebung:
1. [Erster Schritt]
2. [Zweiter Schritt]
3. [Ggf. dritter Schritt]

Risiko wenn unbehoben:
[1 Satz über die möglichen Konsequenzen]

Aufwand: [Niedrig / Mittel / Hoch]

Sei direkt und praktisch. Keine Einleitung, kein Fazit.`;
  }

  return `You are a senior cybersecurity engineer. A dependency scan found the following vulnerability:

Package: ${body.package}@${body.version}
CVE/ID: ${body.vuln_id}
Severity: ${body.severity}
Summary: ${body.summary}
Fixed in version: ${body.fixed_version ?? "No fix available"}

Respond in English, concisely and structured, using exactly this format:

What this means:
[2 sentences: What is the concrete risk for a developer or application?]

Fix steps:
1. [First step]
2. [Second step]
3. [Third step if needed]

Risk if unpatched:
[1 sentence on possible consequences]

Effort: [Low / Medium / High]

Be direct and practical. No intro, no conclusion.`;
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as InsightRequest;

    // Validate required fields
    if (!body.package || !body.vuln_id || !body.summary) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // API key is read server-side only — never exposed to the client
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.error("[/api/insights] ANTHROPIC_API_KEY is not set");
      return NextResponse.json({ error: "AI service not configured" }, { status: 503 });
    }

    const client = new Anthropic({ apiKey });

    const message = await client.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 600,
      messages: [
        {
          role: "user",
          content: buildPrompt(body),
        },
      ],
    });

    // Extract text from response
    const textBlock = message.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      return NextResponse.json({ error: "No response from AI" }, { status: 500 });
    }

    return NextResponse.json({ insight: textBlock.text });
  } catch (err) {
    console.error("[/api/insights] Error:", err);
    return NextResponse.json({ error: "Failed to generate insight" }, { status: 500 });
  }
}