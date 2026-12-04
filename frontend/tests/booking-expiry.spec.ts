import { expect, test } from "@playwright/test";

test("unpaid hold counts down and closes without hiding a booking under review", async ({ page }) => {
  const now = new Date();
  const travelDate = new Date(now.getTime() + 86400000 * 5).toISOString().slice(0, 10);
  const deadline = new Date(now.getTime() + 60000).toISOString();
  await page.clock.install({ time: now });
  const token = `header.${Buffer.from(JSON.stringify({ sub: "test-passenger" })).toString("base64url")}.signature`;
  await page.addInitScript(token => {
    localStorage.setItem("token", token);
    localStorage.setItem("role", "PASSENGER");
  }, token);
  const booking = {
    bookingId: 1, bookingReference: "REF001", bookingStatus: "PENDING_PAYMENT", expiresAt: deadline,
    amount: 1500, passengerName: "Test Passenger", phoneNumber: "0771234567", scheduleId: 1, busId: 1,
    routeSource: "Colombo", routeDestination: "Kandy", travelDate, departureTime: "10:00:00",
    seatNumber: "1", paymentStatus: "NOT_SUBMITTED", canUploadSlip: true,
  };
  await page.route("**/api/passenger/bookings", route => route.fulfill({ json: { data: [
    booking, { ...booking, bookingId: 2, bookingReference: "REF002", seatNumber: "2",
      paymentStatus: "PENDING_VERIFICATION", expiresAt: null, canUploadSlip: false },
  ] } }));
  await page.goto("/passenger/bookings");
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload slip", exact: true })).toBeVisible();
  await page.clock.fastForward(61000);
  await expect(page.getByText("Ref REF002", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Upload slip", exact: true })).toHaveCount(0);
  await page.getByText("Cancelled / expired (1)", { exact: true }).click();
  await expect(page.getByText("Expired", { exact: true })).toBeVisible();
  await expect(page.getByText("Ref REF001", { exact: true })).toBeVisible();
});
