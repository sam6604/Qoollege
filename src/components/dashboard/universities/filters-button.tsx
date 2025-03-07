"use client";

import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

export function FiltersButton() {
  const { toggleSidebar } = useSidebar();

  return (
    <Button
      variant="outline"
      size="icon"
      className="fixed bottom-4 right-4 h-12 w-12 rounded-full shadow-lg md:hidden"
      onClick={toggleSidebar}
    >
      <SlidersHorizontal className="h-5 w-5" />
      <span className="sr-only">Toggle Filters</span>
    </Button>
  );
}
