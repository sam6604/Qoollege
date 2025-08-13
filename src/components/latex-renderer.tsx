"use client";

import { cn } from "@/lib/utils";
import { useMemo } from "react";

interface LaTeXRendererProps {
  content: string;
  className?: string;
  displayMode?: boolean;
}

export function LaTeXRenderer({
  content,
  className,
  displayMode = false,
}: LaTeXRendererProps) {
  const renderedContent = useMemo(() => {
    try {
      // Dynamically import KaTeX to avoid SSR issues
      const katex = require("katex");

      // If displayMode is true, render entire content as display math
      if (displayMode) {
        try {
          return katex.renderToString(content, {
            displayMode: true,
            throwOnError: false,
          });
        } catch (error) {
          console.warn("KaTeX rendering error:", error);
          return content;
        }
      }

      let result = content;

      // Handle display math ($$...$$) first
      if (content.includes("$$")) {
        result = result.replace(/\$\$(.*?)\$\$/g, (match, math) => {
          try {
            return katex.renderToString(math.trim(), {
              displayMode: true,
              throwOnError: false,
            });
          } catch (error) {
            console.warn("KaTeX rendering error:", error);
            return match;
          }
        });
      }

      // Handle inline math ($...$) - avoid processing already handled display math
      if (result.includes("$") && !result.includes("$$")) {
        result = result.replace(/\$(.*?)\$/g, (match, math) => {
          try {
            return katex.renderToString(math.trim(), {
              displayMode: false,
              throwOnError: false,
            });
          } catch (error) {
            console.warn("KaTeX rendering error:", error);
            return match;
          }
        });
      }

      return result;
    } catch (error) {
      console.warn("Failed to load KaTeX:", error);
      return content; // Fallback to plain text
    }
  }, [content, displayMode]);

  return (
    <div
      className={cn(
        "latex-content",
        displayMode && "text-center my-4",
        className
      )}
      style={{
        lineHeight: displayMode ? "1.2" : "1.5",
      }}
      dangerouslySetInnerHTML={{ __html: renderedContent }}
    />
  );
}
