"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { readProgress, saveProgress } from "@/lib/storage";
import { defaultProgress } from "@/lib/trainer";
import type { StoredProgress } from "@/lib/types";

const ProgressContext = createContext<{
  progress: StoredProgress;
  update: (next: StoredProgress) => void;
} | null>(null);
const subscribe = () => () => {};

export function ProgressProvider({children}: {children: React.ReactNode}) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [stored, setStored] = useState(readProgress);
  const progress = ready ? stored : defaultProgress;
  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme;
  }, [progress.theme]);
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (!e.key || e.key === "tense-trainer-progress-v2") setStored(readProgress());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function update(next: StoredProgress) {
    setStored(next);
    saveProgress(next);
  }
  return <ProgressContext.Provider value={{progress,update}}>{children}</ProgressContext.Provider>;
}

export function useProgress() {
  const current = useContext(ProgressContext);
  if (!current) throw new Error("Missing progress provider");
  return current;
}
