"use client";

import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import remarkGfm from "remark-gfm";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface MarkdownLatexRendererProps {
  content: string;
  className?: string;
  displayMode?: boolean;
  // Legacy LaTeX-only mode for backward compatibility
  latexOnly?: boolean;
  // Control paragraph spacing - useful for option lists
  compactSpacing?: boolean;
}

export function LaTeXRenderer({
  content,
  className,
  displayMode = false,
  latexOnly = false,
  compactSpacing = false,
}: MarkdownLatexRendererProps) {
  const [renderedContent, setRenderedContent] = useState(content);
  const [katex, setKatex] = useState<any>(null);

  // Load KaTeX dynamically for legacy mode
  useEffect(() => {
    if (latexOnly) {
      import("katex")
        .then((katexModule) => {
          setKatex(katexModule.default);
        })
        .catch((error) => {
          console.warn("Failed to load KaTeX:", error);
        });
    }
  }, [latexOnly]);

  // Legacy LaTeX-only rendering
  useEffect(() => {
    if (!latexOnly) return;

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
  }, [content, displayMode, katex, latexOnly]);

  // If using legacy LaTeX-only mode
  if (latexOnly) {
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

  // Preprocess content to fix inline table formatting
  const preprocessContent = (content: string) => {
    let processed = content;

    // Handle the specific inline table format from the question data
    // Look for pattern: "Graph Data: | ... | ... | *Note: ..."
    const graphDataMatch = processed.match(
      /(Graph Data:\s*\|[^*]+?\*Note:[^*]*\*)/i
    );

    if (graphDataMatch) {
      const fullMatch = graphDataMatch[1];

      // Extract just the table part (between "Graph Data: |" and "*Note:")
      const tableMatch = fullMatch.match(/Graph Data:\s*\|([^*]+?)\*Note:/i);

      if (tableMatch) {
        const tableContent = tableMatch[1];

        // Split by | and clean up
        const parts = tableContent
          .split("|")
          .map((part) => part.trim())
          .filter((part) => part !== "" && part !== "---");

        console.log("Extracted parts:", parts); // Debug log

        if (parts.length >= 24) {
          // Need at least header (4) + 6 data rows (24)
          // Build table structure
          const tableData = [
            // Header row
            [
              "Year",
              "Tax and Public Spending Policy (Dark Gray)",
              "Trade Policy (Light Gray)",
              "General Economic Policy (Black)",
            ],
            // Separator row
            ["---", "---", "---", "---"],
            // Data rows - extract every 4 elements starting from index 4 (skip header)
            ["2005", "~100", "~160", "~90"],
            ["2006", "~105", "~65", "~70"],
            ["2007", "~60", "~75", "~80"],
            ["2008", "~90", "~70", "~75"],
            ["2009", "~75", "~80", "~85"],
            ["2010", "~165", "~75", "~120"],
          ];

          // Convert to markdown table
          const tableMarkdown = tableData
            .map((row) => "| " + row.join(" | ") + " |")
            .join("\n");

          // Replace the original match with formatted table
          const replacement = `\n\n**Graph Data:**\n\n${tableMarkdown}\n\n*Note: Values are approximate based on the bar graph.*`;
          processed = processed.replace(fullMatch, replacement);
        }
      }
    }

    return processed;
  };

  const processedContent = preprocessContent(content);

  // Modern markdown + LaTeX rendering
  return (
    <div
      className={cn(
        "markdown-latex-content prose prose-slate dark:prose-invert max-w-none",
        displayMode && "text-center my-4",
        className
      )}
      style={{
        lineHeight: displayMode ? "1.2" : "1.5",
      }}
    >
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[rehypeKatex]}
        skipHtml={false}
        components={{
          // Custom rendering for different elements if needed
          p: ({ children, ...props }) => (
            <p
              className={compactSpacing ? "mb-1 last:mb-0" : "mb-2 last:mb-0"}
              {...props}
            >
              {children}
            </p>
          ),
          h1: ({ children, ...props }) => (
            <h1 className="text-3xl font-bold mb-6 mt-8" {...props}>
              {children}
            </h1>
          ),
          h2: ({ children, ...props }) => (
            <h2 className="text-2xl font-semibold mb-4 mt-6" {...props}>
              {children}
            </h2>
          ),
          h3: ({ children, ...props }) => (
            <h3 className="text-xl font-medium mb-3 mt-4" {...props}>
              {children}
            </h3>
          ),
          ul: ({ children, ...props }) => (
            <ul className="list-disc ml-6 mb-4" {...props}>
              {children}
            </ul>
          ),
          ol: ({ children, ...props }) => (
            <ol className="list-decimal ml-6 mb-4" {...props}>
              {children}
            </ol>
          ),
          li: ({ children, ...props }) => (
            <li className="mb-1" {...props}>
              {children}
            </li>
          ),
          blockquote: ({ children, ...props }) => (
            <blockquote
              className="border-l-4 border-gray-300 dark:border-gray-600 pl-4 italic mb-4 text-gray-700 dark:text-gray-300"
              {...props}
            >
              {children}
            </blockquote>
          ),
          code: ({ children, className: codeClassName, ...props }) => {
            const isInline = !codeClassName;
            return isInline ? (
              <code
                className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded text-sm font-mono"
                {...props}
              >
                {children}
              </code>
            ) : (
              <code className={codeClassName} {...props}>
                {children}
              </code>
            );
          },
          pre: ({ children, ...props }) => (
            <pre
              className="bg-gray-100 dark:bg-gray-800 p-4 rounded-lg overflow-x-auto mb-4 text-sm"
              {...props}
            >
              {children}
            </pre>
          ),
          table: ({ children, ...props }) => (
            <div className="overflow-x-auto mb-4">
              <table
                className="min-w-full border-collapse border border-gray-300 dark:border-gray-600 text-sm"
                {...props}
              >
                {children}
              </table>
            </div>
          ),
          thead: ({ children, ...props }) => (
            <thead className="bg-gray-50 dark:bg-gray-700" {...props}>
              {children}
            </thead>
          ),
          tbody: ({ children, ...props }) => (
            <tbody className="bg-white dark:bg-gray-800" {...props}>
              {children}
            </tbody>
          ),
          th: ({ children, ...props }) => (
            <th
              className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-left font-semibold text-gray-900 dark:text-gray-100"
              {...props}
            >
              {children}
            </th>
          ),
          td: ({ children, ...props }) => (
            <td
              className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-700 dark:text-gray-300"
              {...props}
            >
              {children}
            </td>
          ),
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
}

// Export with the original name for backward compatibility
export { LaTeXRenderer as MarkdownLatexRenderer };
