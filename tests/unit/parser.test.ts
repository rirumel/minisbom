import { describe, it, expect } from "vitest";

// ── Inline the functions under test ──────────────────────────────────────────
// We test these in isolation — same logic as in page.tsx and route.ts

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

function cleanVersion(version: string): string {
  return version.replace(/^[\^~>=<!\s]+/, "").split(/\s/)[0] || version;
}

// ── parsePackageJson ──────────────────────────────────────────────────────────
describe("parsePackageJson", () => {
  it("parses dependencies and devDependencies together", () => {
    const input = JSON.stringify({
      dependencies: { lodash: "4.17.20", axios: "0.21.1" },
      devDependencies: { webpack: "4.44.0" },
    });
    const result = parsePackageJson(input);
    expect(result).toEqual({
      lodash: "4.17.20",
      axios: "0.21.1",
      webpack: "4.44.0",
    });
  });

  it("handles missing devDependencies gracefully", () => {
    const input = JSON.stringify({
      dependencies: { express: "4.17.1" },
    });
    const result = parsePackageJson(input);
    expect(result).toEqual({ express: "4.17.1" });
  });

  it("handles missing dependencies gracefully", () => {
    const input = JSON.stringify({
      devDependencies: { jest: "27.0.0" },
    });
    const result = parsePackageJson(input);
    expect(result).toEqual({ jest: "27.0.0" });
  });

  it("returns empty object when both sections are missing", () => {
    const input = JSON.stringify({ name: "my-project", version: "1.0.0" });
    const result = parsePackageJson(input);
    expect(result).toEqual({});
  });

  it("throws on invalid JSON", () => {
    expect(() => parsePackageJson("not json at all")).toThrow();
  });

  it("throws on empty string", () => {
    expect(() => parsePackageJson("")).toThrow();
  });
});

// ── parseRequirementsTxt ──────────────────────────────────────────────────────
describe("parseRequirementsTxt", () => {
  it("parses pinned versions with ==", () => {
    const input = "requests==2.28.0\nflask==2.2.2";
    const result = parseRequirementsTxt(input);
    expect(result).toEqual({ requests: "2.28.0", flask: "2.2.2" });
  });

  it("parses versions with >= operator", () => {
    const input = "django>=3.2.0";
    const result = parseRequirementsTxt(input);
    expect(result).toHaveProperty("django");
  });

  it("parses packages with no version specified", () => {
    const input = "requests";
    const result = parseRequirementsTxt(input);
    expect(result).toEqual({ requests: "*" });
  });

  it("ignores comment lines starting with #", () => {
    const input = "# This is a comment\nrequests==2.28.0";
    const result = parseRequirementsTxt(input);
    expect(result).not.toHaveProperty("#");
    expect(result).toHaveProperty("requests");
  });

  it("ignores -r and -c include directives", () => {
    const input = "-r base.txt\nflask==2.2.2";
    const result = parseRequirementsTxt(input);
    expect(result).not.toHaveProperty("-r");
    expect(result).toEqual({ flask: "2.2.2" });
  });

  it("ignores blank lines", () => {
    const input = "\n\nrequests==2.28.0\n\n";
    const result = parseRequirementsTxt(input);
    expect(Object.keys(result)).toHaveLength(1);
  });

  it("handles mixed operators in one file", () => {
    const input = [
      "requests==2.28.0",
      "flask>=2.0.0",
      "django~=3.2",
      "# comment",
      "celery",
    ].join("\n");
    const result = parseRequirementsTxt(input);
    expect(Object.keys(result)).toHaveLength(4);
    expect(result).toHaveProperty("requests");
    expect(result).toHaveProperty("flask");
    expect(result).toHaveProperty("django");
    expect(result).toHaveProperty("celery");
  });

  it("returns empty object for empty input", () => {
    expect(parseRequirementsTxt("")).toEqual({});
  });
});

// ── cleanVersion ──────────────────────────────────────────────────────────────
describe("cleanVersion", () => {
  it("strips ^ caret prefix", () => {
    expect(cleanVersion("^4.17.20")).toBe("4.17.20");
  });

  it("strips ~ tilde prefix", () => {
    expect(cleanVersion("~2.0.0")).toBe("2.0.0");
  });

  it("strips >= operator", () => {
    expect(cleanVersion(">=1.0.0")).toBe("1.0.0");
  });

  it("strips <= operator", () => {
    expect(cleanVersion("<=3.0.0")).toBe("3.0.0");
  });

  it("strips leading whitespace", () => {
    expect(cleanVersion("  4.17.20")).toBe("4.17.20");
  });

  it("leaves clean versions unchanged", () => {
    expect(cleanVersion("4.17.20")).toBe("4.17.20");
  });

  it("handles * wildcard", () => {
    expect(cleanVersion("*")).toBe("*");
  });

  it("handles versions with multiple parts", () => {
    expect(cleanVersion("^1.2.3-beta.1")).toBe("1.2.3-beta.1");
  });
});