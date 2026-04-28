import { test, expect } from "@playwright/test";

// ── Critical user flow: paste → scan → dashboard ──────────────────────────────

const EXAMPLE_PACKAGE_JSON = JSON.stringify({
  name: "test-project",
  version: "1.0.0",
  dependencies: {
    lodash: "4.17.20",
    axios: "0.21.1",
    "node-fetch": "2.6.1",
  },
}, null, 2);

test.describe("MiniSBOM — Core Scan Flow", () => {

  test("home page loads with correct headline and input card", async ({ page }) => {
    await page.goto("/");

    // Headline visible
    await expect(page.getByText("Dependency Vulnerability")).toBeVisible();
    await expect(page.getByText("Scanner")).toBeVisible();

    // Input tabs visible
    await expect(page.getByText("Paste Content")).toBeVisible();
    await expect(page.getByText("Upload File")).toBeVisible();

    // Scan button visible
    await expect(page.getByRole("button", { name: /Run Security Scan/i })).toBeVisible();
  });

  test("load example button fills the textarea", async ({ page }) => {
    await page.goto("/");

    await page.getByText("Load example").click();
    const textarea = page.locator("textarea");
    const value = await textarea.inputValue();

    expect(value).toContain("lodash");
    expect(value).toContain("dependencies");
  });

  test("shows validation error when scanning empty input", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: /Run Security Scan/i }).click();
    await expect(page.getByText(/paste content or upload/i)).toBeVisible();
  });

  test("shows validation error for invalid JSON", async ({ page }) => {
    await page.goto("/");

    await page.locator("textarea").fill("this is not json");
    await page.getByRole("button", { name: /Run Security Scan/i }).click();
    await expect(page.getByText(/could not parse/i)).toBeVisible();
  });

  test("language toggle switches between EN and DE", async ({ page }) => {
    await page.goto("/");

    // Default is English
    await expect(page.getByText("Paste Content")).toBeVisible();

    // The language toggle is inside the header
    const header = page.locator("header");

    // Switch to German
    await header.getByRole("button", { name: "DE", exact: true }).click();
    await expect(page.getByText("Inhalt einfügen")).toBeVisible();

    // Switch back
    await header.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.getByText("Paste Content")).toBeVisible();
  });

  test("upload tab shows drop zone", async ({ page }) => {
    await page.goto("/");

    await page.getByText("Upload File").click();
    await expect(page.getByText("Drop your file here")).toBeVisible();
    await expect(page.getByText("Supports package.json and requirements.txt")).toBeVisible();
  });

  test("full scan flow: paste → scan → dashboard renders", async ({ page }) => {
    await page.goto("/");

    // Fill textarea with valid package.json
    await page.locator("textarea").fill(EXAMPLE_PACKAGE_JSON);

    // Click scan
    await page.getByRole("button", { name: /Run Security Scan/i }).click();

    // Should navigate to dashboard
    await page.waitForURL("**/dashboard", { timeout: 30000 });

    // Dashboard should show scan summary heading
    await expect(page.getByText("Scan Summary")).toBeVisible({ timeout: 30000 });

    // Summary cards should be visible
    await expect(page.getByText("Total Packages")).toBeVisible();
    await expect(page.getByText("Vulnerable Packages")).toBeVisible();
    await expect(page.getByText("Total CVEs")).toBeVisible();
  });

  test("dashboard export button is present after scan", async ({ page }) => {
    await page.goto("/");
    await page.locator("textarea").fill(EXAMPLE_PACKAGE_JSON);
    await page.getByRole("button", { name: /Run Security Scan/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 30000 });
    await expect(page.getByText("Scan Summary")).toBeVisible({ timeout: 30000 });

    await expect(page.getByRole("button", { name: /Export JSON Report/i })).toBeVisible();
  });

  test("back button navigates to home from dashboard", async ({ page }) => {
    await page.goto("/");
    await page.locator("textarea").fill(EXAMPLE_PACKAGE_JSON);
    await page.getByRole("button", { name: /Run Security Scan/i }).click();
    await page.waitForURL("**/dashboard", { timeout: 30000 });
    await expect(page.getByText("Scan Summary")).toBeVisible({ timeout: 30000 });

    await page.getByText(/New Scan/i).click();
    await expect(page).toHaveURL("/");
  });

});