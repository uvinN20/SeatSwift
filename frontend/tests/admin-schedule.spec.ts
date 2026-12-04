import { expect, test } from "@playwright/test";

const futureDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const token = `header.${Buffer.from(JSON.stringify({ sub: "admin" })).toString("base64url")}.signature`;

test("admin schedule form sends the journey duration", async ({ page }) => {
  await page.route("**/seat-booking-application/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const data = path.endsWith("/routes") ? [{ routeId: 1, source: "Colombo", destination: "Kandy" }]
      : path.endsWith("/buses/1") ? [{ busId: 1, routeId: 1, totalSeats: 40 }] : [];
    return route.fulfill({ json: { status: "SUCCESS", returnCode: "200", data } });
  });
  await page.addInitScript(({ token }) => {
    localStorage.setItem("token", token);
    localStorage.setItem("role", "ADMIN");
  }, { token });
  await page.goto("/admin/schedules");
  await page.getByRole("button", { name: "New schedule", exact: true }).click();
  await page.locator("#sch-route").click();
  await page.getByText("Colombo → Kandy", { exact: true }).last().click();
  await page.locator("#sch-bus").click();
  await page.getByText("Bus #1 · 40 seats", { exact: true }).last().click();
  await page.locator("#sch-date").fill(futureDate);
  await page.locator("#sch-time").fill("15:30");
  await page.getByRole("spinbutton", { name: "Fare per seat (LKR)" }).fill("1500");

  const request = page.waitForRequest(r => r.url().endsWith("/schedules/add") && r.method() === "POST");
  await page.getByRole("button", { name: "Create schedule", exact: true }).click();
  expect((await request).postDataJSON()).toEqual({
    routeId: 1, busId: 1, travelDate: futureDate, departureTime: "15:30:00", journeyDurationMinutes: 120, price: 1500,
  });
});
