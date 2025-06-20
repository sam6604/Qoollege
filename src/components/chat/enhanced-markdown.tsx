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

  // Check if the content contains recommendations (handle both ```recommendations and ```json with recommendations)
  const recommendationsMatch = children.match(
    /```(?:recommendations|json)\s*\n([\s\S]*?)\n```/
  );

  // Check if the content contains university info (handle both ```university and ```json with university)
  const universityInfoMatch = children.match(
    /```(?:university|json)\s*\n([\s\S]*?)\n```/
  );

  // Try to parse recommendations first
  if (recommendationsMatch) {
    try {
      let jsonString = recommendationsMatch[1].trim();

      // Remove any extra backticks or formatting
      jsonString = jsonString.replace(/^```json\s*/, "").replace(/\s*```$/, "");

      const jsonData = JSON.parse(jsonString);

      if (jsonData.type === "university_recommendations") {
        // Split the content to render before and after the recommendations
        const beforeRecommendations = children.substring(
          0,
          recommendationsMatch.index
        );
        const afterRecommendations = children.substring(
          (recommendationsMatch.index || 0) + recommendationsMatch[0].length
        );

        return (
          <>
            {beforeRecommendations && (
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {beforeRecommendations}
                </ReactMarkdown>
              </div>
            )}
            <UniversityRecommendations
              recommendations={jsonData.data.recommendations}
              profileSummary={jsonData.data.profileSummary}
            />
            {afterRecommendations && (
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {afterRecommendations}
                </ReactMarkdown>
              </div>
            )}
          </>
        );
      }
    } catch (error) {
      console.error("Error parsing recommendations data:", error);
      // Fall back to regular markdown if parsing fails
    }
  }

  // Try to parse university info if no recommendations found
  if (universityInfoMatch && !recommendationsMatch) {
    try {
      let jsonString = universityInfoMatch[1].trim();

      // Remove any extra backticks or formatting
      jsonString = jsonString.replace(/^```json\s*/, "").replace(/\s*```$/, "");

      const jsonData = JSON.parse(jsonString);

      if (jsonData.type === "university_info") {
        // Split the content to render before and after the university info
        const beforeUniversityInfo = children.substring(
          0,
          universityInfoMatch.index
        );
        const afterUniversityInfo = children.substring(
          (universityInfoMatch.index || 0) + universityInfoMatch[0].length
        );

        return (
          <>
            {beforeUniversityInfo && (
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {beforeUniversityInfo}
                </ReactMarkdown>
              </div>
            )}
            <UniversityInfoCard university={jsonData.data.university} />
            {afterUniversityInfo && (
              <div className="prose prose-sm max-w-none">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {afterUniversityInfo}
                </ReactMarkdown>
              </div>
            )}
          </>
        );
      }
    } catch (error) {
      console.error("Error parsing university info data:", error);
      // Fall back to regular markdown if parsing fails
    }
  }

  // Default to regular markdown with proper spacing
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
