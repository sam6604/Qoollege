"use client";

import { Markdown } from "./markdown";
import UniversityRecommendations from "./university-recommendations";
import UniversityInfoCard from "./university-info-card";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface EnhancedMarkdownProps {
  children: string;
}

const markdownComponents = {
  p: ({ children }: any) => <p className="mb-4 last:mb-0">{children}</p>,
  ul: ({ children }: any) => (
    <ul className="mb-4 pl-4 space-y-1 list-disc list-outside">{children}</ul>
  ),
  ol: ({ children }: any) => (
    <ol className="mb-4 pl-4 space-y-1 list-decimal list-outside">
      {children}
    </ol>
  ),
  h1: ({ children }: any) => (
    <h1 className="text-xl font-bold mb-3">{children}</h1>
  ),
  h2: ({ children }: any) => (
    <h2 className="text-lg font-semibold mb-3">{children}</h2>
  ),
  h3: ({ children }: any) => (
    <h3 className="text-base font-medium mb-2">{children}</h3>
  ),
  blockquote: ({ children }: any) => (
    <blockquote className="border-l-4 border-gray-300 pl-4 italic mb-4">
      {children}
    </blockquote>
  ),
  strong: ({ children }: any) => (
    <span className="font-semibold">{children}</span>
  ),
  code: ({ node, inline, className, children, ...props }: any) => {
    const match = /language-(\w+)/.exec(className || "");
    return !inline && match ? (
      <pre
        {...props}
        className={`${className} text-sm w-full max-w-full overflow-x-scroll bg-zinc-100 p-3 rounded-lg mt-2 mb-4`}
      >
        <code className={match[1]}>{children}</code>
      </pre>
    ) : (
      <code
        className={`${className} text-sm bg-zinc-100 py-0.5 px-1 rounded-md`}
        {...props}
      >
        {children}
      </code>
    );
  },
};

interface JsonBlock {
  type: "university_info" | "university_recommendations" | "unknown";
  data: any;
  start: number;
  end: number;
  fullMatch: string;
}

function parseJsonBlocks(content: string): JsonBlock[] {
  const jsonBlocks: JsonBlock[] = [];

  // Find all JSON blocks (both ```json and ```university formats)
  const jsonRegex =
    /```(?:json|university|recommendations)\s*\n([\s\S]*?)\n```/g;
  let match;

  while ((match = jsonRegex.exec(content)) !== null) {
    try {
      let jsonString = match[1].trim();

      // Remove any extra backticks or formatting
      jsonString = jsonString.replace(/^```json\s*/, "").replace(/\s*```$/, "");

      const jsonData = JSON.parse(jsonString);

      jsonBlocks.push({
        type: jsonData.type || "unknown",
        data: jsonData,
        start: match.index!,
        end: match.index! + match[0].length,
        fullMatch: match[0],
      });
    } catch (error) {
      console.error("Error parsing JSON block:", error);
      // Skip invalid JSON blocks
    }
  }

  return jsonBlocks.sort((a, b) => a.start - b.start);
}

export default function EnhancedMarkdown({ children }: EnhancedMarkdownProps) {
  // If the content is just JSON without any text, show a thinking indicator
  const isOnlyJson =
    children.trim().startsWith("```json") &&
    children.trim().endsWith("```") &&
    children.split("\n").length < 10; // Likely just a JSON block

  if (isOnlyJson) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 italic">
        <div className="flex gap-1">
          <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
          <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
          <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce"></div>
        </div>
        <span>Processing your request...</span>
      </div>
    );
  }

  const jsonBlocks = parseJsonBlocks(children);

  // If no JSON blocks found, render as regular markdown
  if (jsonBlocks.length === 0) {
    return (
      <div className="prose prose-sm max-w-none">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={markdownComponents}
        >
          {children}
        </ReactMarkdown>
      </div>
    );
  }

  // Render content with JSON blocks replaced by components
  const segments = [];
  let lastIndex = 0;

  for (const block of jsonBlocks) {
    // Add text content before this JSON block
    if (block.start > lastIndex) {
      const textContent = children.substring(lastIndex, block.start).trim();
      if (textContent) {
        segments.push(
          <div key={`text-${lastIndex}`} className="prose prose-sm max-w-none">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={markdownComponents}
            >
              {textContent}
            </ReactMarkdown>
          </div>
        );
      }
    }

    // Add the appropriate component for this JSON block
    if (block.type === "university_recommendations") {
      segments.push(
        <UniversityRecommendations
          key={`rec-${block.start}`}
          recommendations={block.data.data.recommendations}
          profileSummary={block.data.data.profileSummary}
        />
      );
    } else if (block.type === "university_info") {
      segments.push(
        <UniversityInfoCard
          key={`uni-${block.start}`}
          university={block.data.data.university}
        />
      );
    }

    lastIndex = block.end;
  }

  // Add any remaining text content after the last JSON block
  if (lastIndex < children.length) {
    const textContent = children.substring(lastIndex).trim();
    if (textContent) {
      segments.push(
        <div key={`text-${lastIndex}`} className="prose prose-sm max-w-none">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={markdownComponents}
          >
            {textContent}
          </ReactMarkdown>
        </div>
      );
    }
  }

  return <>{segments}</>;
}
