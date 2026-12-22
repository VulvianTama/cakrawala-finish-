"use client";

import { useEffect } from "react";
import { useAppStore } from "./zustand";

export default function Root({ children }) {
  const initTheme = useAppStore((state) => state.initTheme);

  useEffect(() => {
    initTheme();
  }, [initTheme]);

  return <>{children}</>;
}
