"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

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
  const [renderedContent, setRenderedContent] = useState(content);
  const [katex, setKatex] = useState<any>(null);

  // Load KaTeX dynamically
  useEffect(() => {
    import("katex")
      .then((katexModule) => {
        setKatex(katexModule.default);
      })
      .catch((error) => {
        console.warn("Failed to load KaTeX:", error);
      });
  }, []);

  // Render content when KaTeX is loaded or content changes
  useEffect(() => {
    if (!katex) {
      setRenderedContent(content);
      return;
    }

    try {
      // If displayMode is true, render entire content as display math
      if (displayMode) {
        try {
          const rendered = katex.renderToString(content, {
            displayMode: true,
            throwOnError: false,
          });
          setRenderedContent(rendered);
          return;
        } catch (error) {
          console.warn("KaTeX rendering error:", error);
          setRenderedContent(content);
          return;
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

      setRenderedContent(result);
    } catch (error) {
      console.warn("KaTeX processing error:", error);
      setRenderedContent(content);
    }
  }, [content, displayMode, katex]);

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
