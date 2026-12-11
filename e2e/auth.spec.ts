import { expect, test } from "@playwright/test";

// These tests stop before any call to Supabase: they need no account.

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("sends a signed-out visitor to the login screen", async ({ page }) => {
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Connexion", { exact: true })).toBeVisible();
});

test("rejects an invalid email before contacting the server", async ({ page }) => {
  await page.getByPlaceholder("Email").fill("pas-un-email");
  await page.getByPlaceholder("Mot de passe").fill("Pickleball-2026");
  await page.getByText("Se connecter").click();

  await expect(page.getByText("Adresse email invalide.")).toBeVisible();
});

test("asks for the password when it is missing", async ({ page }) => {
  await page.getByPlaceholder("Email").fill("joueur@alc-bouguenais.fr");
  await page.getByText("Se connecter").click();

  await expect(page.getByText("Saisissez votre mot de passe.")).toBeVisible();
});

test("opens the signup screen", async ({ page }) => {
  await page.getByText("Pas encore de compte ? S'inscrire").click();

  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByText("Créer un compte")).toBeVisible();
  await expect(page.getByPlaceholder("Confirmer le mot de passe")).toBeVisible();
});

test("opens the forgotten password screen", async ({ page }) => {
  await page.getByText("Mot de passe oublié ?").click();

  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.getByText("Mot de passe oublié", { exact: true })).toBeVisible();
});
