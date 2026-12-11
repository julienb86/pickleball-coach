import { formatDupr, levelFromDupr, parseDupr } from "@/lib/dupr";

describe("levelFromDupr", () => {
  it("uses the thresholds shared with analyze-drill", () => {
    expect(levelFromDupr(2.9)).toBe("debutant");
    expect(levelFromDupr(3)).toBe("intermediaire");
    expect(levelFromDupr(3.9)).toBe("intermediaire");
    expect(levelFromDupr(4)).toBe("avance");
  });
});

describe("parseDupr", () => {
  it("accepts a French decimal comma and rounds to one decimal", () => {
    expect(parseDupr("3,5")).toBe(3.5);
    expect(parseDupr(" 4.26 ")).toBe(4.3);
  });

  it.each(["", "abc", "0.5", "9"])("rejects %p", (text) => {
    expect(parseDupr(text)).toBeNull();
  });
});

describe("formatDupr", () => {
  it("shows one decimal, or null when empty", () => {
    expect(formatDupr("3")).toBe("3.0");
    expect(formatDupr(null)).toBeNull();
    expect(formatDupr("")).toBeNull();
  });
});
