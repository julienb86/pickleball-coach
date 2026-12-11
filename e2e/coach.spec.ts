import { expect, test } from "@playwright/test";

// Signs in with a real coach account of the TEST database. Set the account in
// the shell, never in a committed file:
//   E2E_COACH_EMAIL=... E2E_COACH_PASSWORD=... npm run e2e
const email = process.env.E2E_COACH_EMAIL;
const password = process.env.E2E_COACH_PASSWORD;

test.skip(!email || !password, "E2E_COACH_EMAIL and E2E_COACH_PASSWORD are not set");

test("a coach signs in and lands on the dashboard", async ({ page }) => {
  await page.goto("/login");
  // Stop here if the dev server is not on the test database.
  await expect(page.getByText("Base de test")).toBeVisible();

  await page.getByPlaceholder("Email").fill(email!);
  await page.getByPlaceholder("Mot de passe").fill(password!);
  await page.getByText("Se connecter").click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Tableau de bord").first()).toBeVisible();
});
