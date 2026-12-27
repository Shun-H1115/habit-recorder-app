import { describe, it, expect } from "vitest";
import {
  addDays,
  dateKey,
  monthDays,
  gradient,
  streak,
  validateDay,
  validateHabit,
  validDate,
  type Habit,
} from "../src/domain";
const habits: Habit[] = [
  { id: "english", name: "英語", color: "#5789E8", archived: false },
];
describe("calendar and record integrity", () => {
  it("keeps date keys local and crosses leap years correctly", () => {
    expect(dateKey(new Date(2024, 1, 29, 23))).toBe("2024-02-29");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDays("2025-01-01", -1)).toBe("2024-12-31");
    expect(monthDays(2024, 1)).toEqual({ offset: 3, count: 29 });
    expect(validDate("2025-02-29")).toBe(false);
  });
  it("blends all colors while rejecting injected styles", () => {
    expect(gradient(["#5789E8", "#65C6CC", "#9B9AE5"])).toBe(
      "linear-gradient(135deg, #5789E8, #65C6CC, #9B9AE5)",
    );
    expect(gradient(["url(https://example.com)"])).toBe("");
  });
  it("continues yesterday streak before today is recorded, ignoring empty days", () => {
    const days = ["2026-12-15", "2026-12-16"].map((date) => ({
      date,
      entries: [{ habitId: "english", note: "" }],
    }));
    expect(streak(days, "2026-12-17")).toBe(2);
    expect(
      streak([...days, { date: "2026-12-17", entries: [] }], "2026-12-17"),
    ).toBe(2);
    expect(streak(days, "2026-12-18")).toBe(0);
  });
  it("rejects future dates, duplicate habits, unknown habits and oversized notes", () => {
    for (const day of [
      { date: "2026-12-18", entries: [] },
      { date: "2026-02-30", entries: [] },
      { date: "2026-12-16", entries: [{ habitId: "x", note: "" }] },
      {
        date: "2026-12-16",
        entries: [{ habitId: "english", note: "a".repeat(2001) }],
      },
      {
        date: "2026-12-16",
        entries: [
          { habitId: "english", note: "" },
          { habitId: "english", note: "" },
        ],
      },
    ])
      expect(() => validateDay(day, habits, "2026-12-17")).toThrow();
  });
  it("accepts historical records, Unicode notes and clearing a day", () => {
    expect(() =>
      validateDay(
        {
          date: "2020-02-29",
          entries: [{ habitId: "english", note: "単語を20個覚えた📖" }],
        },
        habits,
        "2026-12-17",
      ),
    ).not.toThrow();
    expect(() =>
      validateDay({ date: "2020-02-29", entries: [] }, habits, "2026-12-17"),
    ).not.toThrow();
  });
  it("validates habit names and color values", () => {
    expect(() => validateHabit({ ...habits[0], name: " " })).toThrow();
    expect(() => validateHabit({ ...habits[0], color: "red" })).toThrow();
    expect(() =>
      validateHabit({ ...habits[0], name: "a".repeat(41) }),
    ).toThrow();
  });
});
