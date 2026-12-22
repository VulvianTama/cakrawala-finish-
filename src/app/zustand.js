import { create } from "zustand";

function applyThemeToDocument(theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.classList.remove("light", "dark");
  root.classList.add(theme);
}

export const useAppStore = create((set, get) => ({
  theme: "light",
  user: null,
  isAuthLoading: false,

  initTheme: () => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("cakrawala-theme");
    const prefersDark = window.matchMedia?.(
      "(prefers-color-scheme: dark)",
    ).matches;
    const resolved =
      saved === "dark" || saved === "light"
        ? saved
        : prefersDark
          ? "dark"
          : "light";
    applyThemeToDocument(resolved);
    set({ theme: resolved });
  },

  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem("cakrawala-theme", theme);
    }
    applyThemeToDocument(theme);
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },

  setUser: (user) => set({ user }),

  fetchMe: async () => {
    set({ isAuthLoading: true });
    try {
      const res = await fetch("/api/auth/me", { credentials: "include" });
      if (!res.ok) {
        set({ user: null, isAuthLoading: false });
        return null;
      }
      const json = await res.json();
      const user = json?.data ?? null;
      set({ user, isAuthLoading: false });
      return user;
    } catch {
      set({ user: null, isAuthLoading: false });
      return null;
    }
  },

  logout: async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      set({ user: null });
    }
  },
}));
