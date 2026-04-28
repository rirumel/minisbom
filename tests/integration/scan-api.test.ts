import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock fetch globally before importing the route ────────────────────────────
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// ── OSV mock responses ────────────────────────────────────────────────────────
const OSV_VULNERABLE_RESPONSE = {
  vulns: [
    {
      id: "GHSA-jf85-cpcp-j695",
      summary: "Prototype pollution in lodash",
      published: "2019-07-10T00:00:00Z",
      database_specific: { severity: "HIGH" },
      affected: [{
        ranges: [{
          type: "ECOSYSTEM",
          events: [{ introduced: "0" }, { fixed: "4.17.21" }],
        }],
      }],
      references: [
        { url: "https://nvd.nist.gov/vuln/detail/CVE-2019-10744" },
      ],
    },
  ],
};

const OSV_CLEAN_RESPONSE = { vulns: [] };

// ── Helper: create a mock NextRequest ─────────────────────────────────────────
function createMockRequest(body: unknown) {
  return {
    json: async () => body,
  } as unknown as Request;
}

// ── Import handler after mocks are set up ─────────────────────────────────────
// We use a dynamic import so the vi.stubGlobal above is applied first
async function getHandler() {
  const mod = await import("../../app/api/scan/route");
  return mod.POST;
}

// ── Tests ─────────────────────────────────────────────────────────────────────
describe("POST /api/scan", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("returns 400 when packages array is empty", async () => {
    const POST = await getHandler();
    const req = createMockRequest({ packages: [], ecosystem: "npm" });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toHaveProperty("error");
  });

  it("returns 400 when packages is missing", async () => {
    const POST = await getHandler();
    const req = createMockRequest({ ecosystem: "npm" });
    const res = await POST(req as never);
    expect(res.status).toBe(400);
  });

  it("returns scan results with vulnerabilities for a known bad package", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => OSV_VULNERABLE_RESPONSE,
    });

    const POST = await getHandler();
    const req = createMockRequest({
      packages: [{ name: "lodash", version: "4.17.20" }],
      ecosystem: "npm",
    });

    const res = await POST(req as never);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.total_packages).toBe(1);
    expect(body.vulnerable_packages).toBe(1);
    expect(body.total_vulnerabilities).toBe(1);
    expect(body.severity_counts.HIGH).toBe(1);
    expect(body.results[0].name).toBe("lodash");
    expect(body.results[0].vulnerabilities[0].id).toBe("GHSA-jf85-cpcp-j695");
    expect(body.results[0].vulnerabilities[0].fixed_version).toBe("4.17.21");
  });

  it("returns clean result when OSV finds no vulnerabilities", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => OSV_CLEAN_RESPONSE,
    });

    const POST = await getHandler();
    const req = createMockRequest({
      packages: [{ name: "react", version: "18.2.0" }],
      ecosystem: "npm",
    });

    const res = await POST(req as never);
    const body = await res.json();
    expect(body.vulnerable_packages).toBe(0);
    expect(body.total_vulnerabilities).toBe(0);
    expect(body.results[0].vulnerabilities).toHaveLength(0);
  });

  it("handles OSV API failure gracefully — returns empty vulns for that package", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false });

    const POST = await getHandler();
    const req = createMockRequest({
      packages: [{ name: "some-package", version: "1.0.0" }],
      ecosystem: "npm",
    });

    const res = await POST(req as never);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results[0].vulnerabilities).toHaveLength(0);
  });

  it("scans multiple packages and aggregates severity counts", async () => {
    // First package: vulnerable
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => OSV_VULNERABLE_RESPONSE,
    });
    // Second package: clean
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => OSV_CLEAN_RESPONSE,
    });

    const POST = await getHandler();
    const req = createMockRequest({
      packages: [
        { name: "lodash", version: "4.17.20" },
        { name: "react", version: "18.2.0" },
      ],
      ecosystem: "npm",
    });

    const res = await POST(req as never);
    const body = await res.json();
    expect(body.total_packages).toBe(2);
    expect(body.vulnerable_packages).toBe(1);
    expect(body.results[0].name).toBe("lodash"); // sorted: vulnerable first
  });

  it("strips version range prefixes before querying OSV", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => OSV_CLEAN_RESPONSE,
    });

    const POST = await getHandler();
    const req = createMockRequest({
      packages: [{ name: "lodash", version: "^4.17.20" }],
      ecosystem: "npm",
    });

    await POST(req as never);

    // Verify fetch was called with cleaned version (no ^)
    const callBody = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(callBody.version).toBe("4.17.20");
  });

  it("includes scanned_at timestamp in response", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => OSV_CLEAN_RESPONSE,
    });

    const POST = await getHandler();
    const req = createMockRequest({
      packages: [{ name: "react", version: "18.2.0" }],
      ecosystem: "npm",
    });

    const res = await POST(req as never);
    const body = await res.json();
    expect(body.scanned_at).toBeDefined();
    expect(new Date(body.scanned_at).getTime()).not.toBeNaN();
  });
});