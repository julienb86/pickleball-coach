import {
  formatLongDate,
  formatSessionLabel,
  formatShortDate,
  monthGrid,
  nextSessionDate,
  toISODate,
  upcomingSessionDates,
} from "@/lib/dates";

// 2026-11-16 is a Monday, 2026-11-18 a Wednesday.
describe("session schedule", () => {
  it("keeps a session day as the next session", () => {
    expect(nextSessionDate("2026-11-16")).toBe("2026-11-16");
  });

  it("skips to the next Monday or Wednesday", () => {
    expect(nextSessionDate("2026-11-19")).toBe("2026-11-23");
    expect(upcomingSessionDates("2026-11-17", 3)).toEqual(["2026-11-18", "2026-11-23", "2026-11-25"]);
  });

  it("labels Wednesday slots and Monday's single session", () => {
    expect(formatSessionLabel("2026-11-18", "18-20")).toBe("mercredi 18 novembre 2026, 18h-20h");
    expect(formatSessionLabel("2026-11-16", "unique")).toBe("lundi 16 novembre 2026");
  });
});

describe("formatting", () => {
  it("formats local dates without shifting the day", () => {
    expect(toISODate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(formatShortDate("2026-01-05")).toBe("05/01/2026");
    expect(formatLongDate("2026-12-31")).toBe("jeudi 31 décembre 2026");
  });
});

describe("monthGrid", () => {
  it("starts weeks on Monday and pads with null", () => {
    // December 2026 starts on a Tuesday and has 31 days.
    const weeks = monthGrid(2026, 11);
    expect(weeks[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });
});
