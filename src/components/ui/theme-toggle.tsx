"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useThemeStore, type ThemeMode } from "@/store/themeStore";
import { Moon, Sun, Laptop } from "lucide-react";

function applyThemeClass(mode: ThemeMode) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = mode === "dark" || (mode === "system" && prefersDark);

  // Set color scheme
  root.style.colorScheme = isDark ? "dark" : "light";

  // Toggle dark class for CSS variables
  if (isDark) {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export default function ThemeToggle() {
  const pathname = usePathname();
  const { mode, setMode } = useThemeStore();
  const [mounted, setMounted] = useState(false);
  
  // Check if current route is an admin route
  const isAdminRoute = pathname?.includes("/admin");

  useEffect(() => {
    setMounted(true);
  }, []);

  // Force light mode on admin routes
  useEffect(() => {
    if (!mounted) return;
    if (isAdminRoute) {
      applyThemeClass("light");
    } else {
      applyThemeClass(mode);
    }
  }, [mode, mounted, isAdminRoute]);

  useEffect(() => {
    if (!mounted || isAdminRoute) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      const current = useThemeStore.getState().mode;
      if (current === "system") {
        applyThemeClass("system");
      }
    };
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [mounted, isAdminRoute]);

  const options = useMemo(
    () => [
      {
        key: "light" as ThemeMode,
        icon: <Sun className="h-4 w-4" />,
        label: "Light",
      },
      {
        key: "dark" as ThemeMode,
        icon: <Moon className="h-4 w-4" />,
        label: "Dark",
      },
      {
        key: "system" as ThemeMode,
        icon: <Laptop className="h-4 w-4" />,
        label: "System",
      },
    ],
    []
  );

  // Don't render theme toggle on admin routes
  if (!mounted || isAdminRoute) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="rounded-full border bg-background/80 backdrop-blur px-2 py-1 shadow-md flex items-center gap-1">
        {options.map((opt) => (
          <button
            key={opt.key}
            aria-label={`Use ${opt.label} theme`}
            className={`p-2 rounded-full transition-colors ${
              mode === opt.key ? "bg-primary/10 text-primary" : "hover:bg-muted"
            }`}
            onClick={() => setMode(opt.key)}
          >
            {opt.icon}
          </button>
        ))}
      </div>
    </div>
  );
}
