import type { Window } from "./types.js";

const TIMEZONE = "Asia/Kolkata";

export function calendarDay(date: Date, timeZone = TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function dayStart(day: string): Date {
  return new Date(`${day}T00:00:00+05:30`);
}

function nextDay(day: string): string {
  const start = dayStart(day);
  return calendarDay(new Date(start.getTime() + 36 * 60 * 60 * 1000));
}

function assertDay(day: string, flag: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new Error(`${flag} must be YYYY-MM-DD`);
  }
}

export function windowFor(now: Date, since?: string): Window {
  const today = calendarDay(now);
  const startDay = since ?? today;
  assertDay(startDay, "--since");
  const start = dayStart(startDay);
  const end = dayStart(nextDay(today));
  if (start >= end) {
    throw new Error("--since is after today in Asia/Kolkata");
  }
  const label = startDay === today ? today : `${startDay} to ${today}`;
  return { start, end, label };
}

export function windowForDay(day: string, now = new Date()): Window {
  assertDay(day, "date");
  const today = calendarDay(now);
  if (day > today) {
    throw new Error("date is after today in Asia/Kolkata");
  }
  return {
    start: dayStart(day),
    end: dayStart(nextDay(day)),
    label: day,
  };
}

export function windowFromArgs(now: Date, args: { date?: string; since?: string }): Window {
  if (args.date) return windowForDay(args.date, now);
  return windowFor(now, args.since);
}

export function inWindow(iso: string | null, window: Window): boolean {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return time >= window.start.getTime() && time < window.end.getTime();
}

export function searchPadding(window: Window): string {
  const day = 24 * 60 * 60 * 1000;
  const from = new Date(window.start.getTime() - day).toISOString().slice(0, 10);
  const to = new Date(window.end.getTime() + day).toISOString().slice(0, 10);
  return `${from}..${to}`;
}
