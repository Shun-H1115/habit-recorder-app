import { generateClient } from "aws-amplify/data";
import type { Schema } from "../amplify/data/resource";
import {
  type Journal,
  type Habit,
  type Day,
  validateHabit,
  validateDay,
} from "./domain";
const KEY = "iroha-local-v1";
let client: ReturnType<typeof generateClient<Schema>>;
const api = () => (client ??= generateClient<Schema>({ authMode: "userPool" }));
function checked<T>(result: {
  data: T;
  errors?: readonly { message: string }[];
}) {
  if (result.errors?.length)
    throw new Error("クラウドに接続できませんでした。もう一度お試しください。");
  return result.data;
}
export function writeLocal(journal: Journal) {
  localStorage.setItem(KEY, JSON.stringify(journal));
}
export async function loadJournal(cloud: boolean): Promise<Journal> {
  if (!cloud) {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { habits: [], days: [] };
    try {
      const value = JSON.parse(raw) as Journal;
      if (!Array.isArray(value.habits) || !Array.isArray(value.days))
        throw new Error();
      value.habits.forEach(validateHabit);
      value.days.forEach((d) => validateDay(d, value.habits));
      return value;
    } catch {
      throw new Error(
        "保存データを読み込めませんでした。ブラウザーの保存データを確認してください。",
      );
    }
  }
  const habits: Habit[] = [];
  const days: Day[] = [];
  let nextToken: string | null | undefined;
  do {
    const result = await api().models.Habit.list({ limit: 100, nextToken });
    const rows = checked(result);
    habits.push(
      ...rows.map((h) => ({
        id: h.id,
        name: h.name,
        color: h.color,
        archived: h.archived,
      })),
    );
    nextToken = result.nextToken;
  } while (nextToken);
  do {
    const result = await api().models.Day.list({ limit: 100, nextToken });
    const rows = checked(result);
    days.push(
      ...rows.map((d) => ({
        date: d.date,
        entries: d.entries
          .filter((e) => e != null)
          .map((e) => ({ habitId: e.habitId, note: e.note })),
      })),
    );
    nextToken = result.nextToken;
  } while (nextToken);
  return { habits, days };
}
export async function saveHabit(
  cloud: boolean,
  habit: Habit,
  journal: Journal,
) {
  validateHabit(habit);
  const exists = journal.habits.some((h) => h.id === habit.id);
  if (cloud) {
    checked(
      await (exists
        ? api().models.Habit.update(habit)
        : api().models.Habit.create(habit)),
    );
  }
  const next = {
    ...journal,
    habits: exists
      ? journal.habits.map((h) => (h.id === habit.id ? habit : h))
      : [...journal.habits, habit],
  };
  if (!cloud) writeLocal(next);
  return next;
}
export async function saveDay(cloud: boolean, day: Day, journal: Journal) {
  validateDay(day, journal.habits);
  if (cloud) {
    const existing = checked(await api().models.Day.get({ date: day.date }));
    checked(
      await (existing
        ? api().models.Day.update(day)
        : api().models.Day.create(day)),
    );
  }
  const next = {
    ...journal,
    days: [...journal.days.filter((d) => d.date !== day.date), day],
  };
  if (!cloud) writeLocal(next);
  return next;
}
