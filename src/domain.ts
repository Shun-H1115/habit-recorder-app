export type Habit = {
  id: string;
  name: string;
  color: string;
  archived: boolean;
};
export type Entry = { habitId: string; note: string };
export type Day = { date: string; entries: Entry[] };
export type Journal = { habits: Habit[]; days: Day[] };
export const COLORS = [
  "#5789E8",
  "#7CB9E8",
  "#65C6CC",
  "#9B9AE5",
  "#D6A3D8",
  "#E8B779",
  "#81B69B",
  "#E8999E",
];
export const dateKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const parseDate = (key: string) => new Date(`${key}T12:00:00`);
export function validDate(key: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(key) &&
    !Number.isNaN(parseDate(key).getTime()) &&
    dateKey(parseDate(key)) === key &&
    key >= "1900-01-01"
  );
}
export function addDays(key: string, amount: number) {
  const d = parseDate(key);
  d.setDate(d.getDate() + amount);
  return dateKey(d);
}
export function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1, 12);
  return {
    offset: (first.getDay() + 6) % 7,
    count: new Date(year, month + 1, 0).getDate(),
  };
}
export function gradient(colors: string[]) {
  const safe = colors.filter((c) => /^#[\da-f]{6}$/i.test(c));
  return safe.length > 1
    ? `linear-gradient(135deg, ${safe.join(", ")})`
    : safe[0] || "";
}
export function streak(days: Day[], today: string) {
  const dates = new Set(
    days.filter((d) => d.entries.length).map((d) => d.date),
  );
  let cursor = dates.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (dates.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}
export function validateHabit(habit: Habit) {
  if (
    !habit.id ||
    !habit.name.trim() ||
    habit.name.length > 40 ||
    !/^#[\da-f]{6}$/i.test(habit.color) ||
    typeof habit.archived !== "boolean"
  )
    throw new Error("習慣名は1〜40文字、色は有効なカラーを指定してください。");
}
export function validateDay(
  day: Day,
  habits: Habit[],
  today = dateKey(new Date()),
) {
  if (!validDate(day.date) || day.date > today)
    throw new Error("今日以前の有効な日付を選んでください。");
  if (
    new Set(day.entries.map((e) => e.habitId)).size !== day.entries.length ||
    day.entries.some(
      (e) =>
        !habits.some((h) => h.id === e.habitId) ||
        typeof e.note !== "string" ||
        e.note.length > 2000,
    )
  )
    throw new Error("記録の内容を確認してください。メモは2,000文字までです。");
}
export function demoJournal(today: string): Journal {
  const habits = ["英語を学ぶ", "本を読む", "コードを書く"].map((name, i) => ({
    id: `demo-${i}`,
    name,
    color: COLORS[i],
    archived: false,
  }));
  const days: Day[] = [];
  for (let i = 1; i < 86; i++) {
    if (i % 7 === 0 || i % 11 === 0) continue;
    days.push({
      date: addDays(today, -i),
      entries: habits
        .filter((_, j) => (i + j) % 3 !== 0)
        .map((h) => ({
          habitId: h.id,
          note: i === 1 ? "小さくても、今日の一歩を積み重ねる。" : "",
        })),
    });
  }
  return { habits, days };
}
