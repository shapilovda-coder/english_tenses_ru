"use client";

import { defaultProgress } from "@/lib/trainer";
import type { StoredProgress } from "@/lib/types";

const STORAGE_KEY = "tense-trainer-progress-v2";
const count = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;
const strings = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === "string");

export function readProgress(): StoredProgress {
  const fallback = () => structuredClone(defaultProgress);
  if (typeof window === "undefined") return fallback();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback();
    const data = JSON.parse(raw) as StoredProgress;
    if (data?.version !== 2 || !data.tenseStats || Array.isArray(data.tenseStats) ||
        typeof data.tenseStats !== "object" || !Array.isArray(data.recentSessions)) return fallback();
    const result = fallback();
    result.theme = data.theme === "dark" ? "dark" : "light";
    result.lastPracticeDate = typeof data.lastPracticeDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(data.lastPracticeDate) ? data.lastPracticeDate : null;
    result.streak = count(data.streak) ? data.streak : 0;
    result.lastPracticedTenseIds = strings(data.lastPracticedTenseIds) ? data.lastPracticedTenseIds : [];
    result.recentSessions = data.recentSessions.filter((session) =>
      session && typeof session.id === "string" && typeof session.label === "string" &&
      typeof session.date === "string" && Number.isFinite(Date.parse(session.date)) &&
      strings(session.selectedTenseIds) && strings(session.weakPatterns) &&
      count(session.accuracy) && session.accuracy <= 100 && count(session.attempted) &&
      count(session.correct) && session.correct <= session.attempted
    ).slice(0, 8);
    result.tenseStats = Object.fromEntries(Object.entries(data.tenseStats).filter(([, stat]) =>
      stat && count(stat.attempted) && count(stat.correct) && stat.correct <= stat.attempted &&
      stat.mistakes && typeof stat.mistakes === "object" && !Array.isArray(stat.mistakes) &&
      Object.values(stat.mistakes).every(count)
    ));
    const stats = Object.values(result.tenseStats);
    result.totalQuestions = count(data.totalQuestions) ? data.totalQuestions : stats.reduce((sum, s) => sum + s.attempted, 0);
    result.totalCorrect = count(data.totalCorrect) && data.totalCorrect <= result.totalQuestions
      ? data.totalCorrect : Math.min(result.totalQuestions, stats.reduce((sum, s) => sum + s.correct, 0));
    return result;
  } catch {
    return fallback();
  }
}

export function saveProgress(progress: StoredProgress) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Practice remains available when storage is disabled.
  }
}
