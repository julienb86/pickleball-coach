import {
  authErrorMessage,
  getPasswordRules,
  isStrongPassword,
  isValidEmail,
  normalizeEmail,
} from "@/lib/validation";

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Coach@ALC.fr ")).toBe("coach@alc.fr");
  });
});

describe("isValidEmail", () => {
  it.each(["joueur@alc-bouguenais.fr", "a.b+c@club.co", " Coach@Club.FR "])("accepts %s", (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(["", "sans-arobase.fr", "a@b", "a@@b.fr", ".a@b.fr", "a.@b.fr", "a..b@c.fr", "a b@c.fr", "a@-b.fr"])(
    "rejects %p",
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    },
  );

  it("rejects a local part over 64 characters", () => {
    expect(isValidEmail(`${"a".repeat(65)}@club.fr`)).toBe(false);
  });
});

describe("password rules", () => {
  it("accepts a password that meets every rule", () => {
    expect(isStrongPassword("Pickleball-2026")).toBe(true);
  });

  it("lists the rules still missing", () => {
    const missing = getPasswordRules("pickle").filter((rule) => !rule.met).map((rule) => rule.label);
    expect(missing).toEqual([
      "Au moins 10 caractères",
      "Une lettre majuscule",
      "Un chiffre",
      "Un caractère spécial (!@#$…)",
    ]);
  });
});

describe("authErrorMessage", () => {
  it("translates known Supabase codes", () => {
    expect(authErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(
      "Email ou mot de passe incorrect.",
    );
  });

  it("falls back to the original message", () => {
    expect(authErrorMessage({ code: "unknown", message: "Something odd" })).toBe("Something odd");
  });
});
