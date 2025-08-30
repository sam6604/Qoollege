// "use client";

// import { Markdown } from "./markdown";
// import UniversityRecommendations from "./university-recommendations";
// import UniversityInfoCard from "./university-info-card";
// import ReactMarkdown from "react-markdown";
// import remarkGfm from "remark-gfm";

// interface EnhancedMarkdownProps {
//   children: string;
// }

// const markdownComponents = {
//   p: ({ children }: any) => <p className="mb-4 last:mb-0">{children}</p>,
//   ul: ({ children }: any) => (
//     <ul className="mb-4 pl-4 space-y-1 list-disc list-outside">{children}</ul>
//   ),
//   ol: ({ children }: any) => (
//     <ol className="mb-4 pl-4 space-y-1 list-decimal list-outside">
//       {children}
//     </ol>
//   ),
//   h1: ({ children }: any) => (
//     <h1 className="text-xl font-bold mb-3">{children}</h1>
//   ),
//   h2: ({ children }: any) => (
//     <h2 className="text-lg font-semibold mb-3">{children}</h2>
//   ),
//   h3: ({ children }: any) => (
//     <h3 className="text-base font-medium mb-2">{children}</h3>
//   ),
//   blockquote: ({ children }: any) => (
//     <blockquote className="border-l-4 border-border pl-4 italic mb-4">
//       {children}
//     </blockquote>
//   ),
//   strong: ({ children }: any) => (
//     <span className="font-semibold">{children}</span>
//   ),
//   code: ({ node, inline, className, children, ...props }: any) => {
//     const match = /language-(\w+)/.exec(className || "");
//     return !inline && match ? (
//       <pre
//         {...props}
//         className={`${className} text-sm w-full max-w-full overflow-x-scroll bg-muted p-3 rounded-lg mt-2 mb-4`}
//       >
//         <code className={match[1]}>{children}</code>
//       </pre>
//     ) : (
//       <code
//         className={`${className} text-sm bg-muted py-0.5 px-1 rounded-md`}
//         {...props}
//       >
//         {children}
//       </code>
//     );
//   },
// };

// interface JsonBlock {
//   type: "university_info" | "university_recommendations" | "unknown";
//   data: any;
//   start: number;
//   end: number;
//   fullMatch: string;
// }

// function parseJsonBlocks(content: string): JsonBlock[] {
//   const jsonBlocks: JsonBlock[] = [];

//   // More robust regex to handle various formats including properly formatted code blocks
//   const jsonRegex =
//     /```(?:json|university|recommendations)\s*\n?([\s\S]*?)```/g;
//   let match;

//   while ((match = jsonRegex.exec(content)) !== null) {
//     try {
//       let jsonString = match[1].trim();

//       // Remove any extra backticks or formatting that might be captured
//       jsonString = jsonString.replace(/^```\w*\s*/, "").replace(/\s*```$/, "");

//       // Find the complete JSON object by matching braces
//       const firstBraceIndex = jsonString.indexOf("{");
//       if (firstBraceIndex === -1) {
//         console.warn("No opening brace found in JSON block");
//         continue;
//       }

//       // Count braces to find the complete JSON object
//       let braceCount = 0;
//       let endIndex = firstBraceIndex;

//       for (let i = firstBraceIndex; i < jsonString.length; i++) {
//         if (jsonString[i] === "{") {
//           braceCount++;
//         } else if (jsonString[i] === "}") {
//           braceCount--;
//           if (braceCount === 0) {
//             endIndex = i;
//             break;
//           }
//         }
//       }

//       // Extract the complete JSON object
//       const cleanJsonString = jsonString.substring(
//         firstBraceIndex,
//         endIndex + 1
//       );

//       // Validate that we have a complete JSON object
//       if (braceCount !== 0) {
//         console.warn("Incomplete JSON object detected, skipping");
//         continue;
//       }

//       const jsonData = JSON.parse(cleanJsonString);

//       jsonBlocks.push({
//         type: jsonData.type || "unknown",
//         data: jsonData,
//         start: match.index!,
//         end: match.index! + match[0].length,
//         fullMatch: match[0],
//       });
//     } catch (error) {
//       console.error("Error parsing JSON block:", error);
//       console.error("Original match length:", match[0].length);

//       // Enhanced fallback parsing for various edge cases
//       try {
//         const jsonString = match[1].trim();

//         // Method 1: Look for type field to identify the JSON structure
//         const typeMatch = jsonString.match(
//           /"type":\s*"(university_info|university_recommendations)"/
//         );
//         if (typeMatch) {
//           console.log("Found type in fallback:", typeMatch[1]);

//           // Method 2: Try to find a complete JSON object more carefully
//           let bestJsonString = "";
//           let maxValidLength = 0;

//           // Try different potential end points
//           const possibleEnds = [
//             jsonString.lastIndexOf("}}"),
//             jsonString.lastIndexOf("}"),
//             jsonString.indexOf("}}") + 2,
//             jsonString.indexOf("}") + 1,
//           ];

//           for (const endPos of possibleEnds) {
//             if (endPos > 0) {
//               const testJson = jsonString.substring(0, endPos);
//               const startBrace = testJson.indexOf("{");
//               if (startBrace >= 0) {
//                 const candidateJson = testJson.substring(startBrace);
//                 try {
//                   const parsed = JSON.parse(candidateJson);
//                   if (parsed.type && candidateJson.length > maxValidLength) {
//                     bestJsonString = candidateJson;
//                     maxValidLength = candidateJson.length;
//                   }
//                 } catch (e) {
//                   // This candidate didn't work, try next
//                 }
//               }
//             }
//           }

//           if (bestJsonString) {
//             const jsonData = JSON.parse(bestJsonString);
//             jsonBlocks.push({
//               type: jsonData.type,
//               data: jsonData,
//               start: match.index!,
//               end: match.index! + match[0].length,
//               fullMatch: match[0],
//             });
//             console.log("Successfully parsed with enhanced fallback method");
//             continue;
//           }
//         }
//       } catch (fallbackError) {
//         console.error("Enhanced fallback parsing also failed:", fallbackError);
//         // Skip invalid JSON blocks
//       }
//     }
//   }

//   // Also look for raw JSON objects that aren't wrapped in code blocks
//   // This handles the case where the response contains naked JSON
//   const rawJsonRegex =
//     /\{\s*"type":\s*"university_(?:info|recommendations)"[\s\S]*?\}(?=\s*```|\s*$|\s*\n\s*[A-Z])/g;
//   let rawMatch;

//   while ((rawMatch = rawJsonRegex.exec(content)) !== null) {
//     try {
//       // Clean up the JSON string by handling escaped newlines and quotes
//       let rawJsonString = rawMatch[0];

//       // Handle escaped characters that might have been introduced by the LLM
//       rawJsonString = rawJsonString
//         .replace(/\\n/g, "") // Remove escaped newlines
//         .replace(/\\\"/g, '"') // Fix escaped quotes
//         .replace(/\s+/g, " ") // Normalize whitespace
//         .trim();

//       // Try to find the complete JSON object
//       let braceCount = 0;
//       let endIndex = 0;

//       for (let i = 0; i < rawJsonString.length; i++) {
//         if (rawJsonString[i] === "{") {
//           braceCount++;
//         } else if (rawJsonString[i] === "}") {
//           braceCount--;
//           if (braceCount === 0) {
//             endIndex = i;
//             break;
//           }
//         }
//       }

//       if (braceCount === 0 && endIndex > 0) {
//         const completeJsonString = rawJsonString.substring(0, endIndex + 1);
//         const jsonData = JSON.parse(completeJsonString);

//         // Check if this JSON block overlaps with an already found block
//         const overlaps = jsonBlocks.some(
//           (existingBlock) =>
//             rawMatch.index! < existingBlock.end &&
//             rawMatch.index! + rawMatch[0].length > existingBlock.start
//         );

//         if (!overlaps) {
//           jsonBlocks.push({
//             type: jsonData.type || "unknown",
//             data: jsonData,
//             start: rawMatch.index!,
//             end: rawMatch.index! + rawMatch[0].length,
//             fullMatch: rawMatch[0],
//           });
//         }
//       }
//     } catch (error) {
//       console.error("Error parsing raw JSON block:", error);
//     }
//   }

//   return jsonBlocks.sort((a, b) => a.start - b.start);
// }

// export default function EnhancedMarkdown({ children }: EnhancedMarkdownProps) {
//   // If the content is just JSON without any text, show a thinking indicator
//   const isOnlyJson =
//     children.trim().startsWith("```json") &&
//     children.trim().endsWith("```") &&
//     children.split("\n").length < 10; // Likely just a JSON block

//   if (isOnlyJson) {
//     return (
//       <div className="flex items-center gap-2 text-sm text-muted-foreground italic">
//         <div className="flex gap-1">
//           <div className="w-1 h-1 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.3s]"></div>
//           <div className="w-1 h-1 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.15s]"></div>
//           <div className="w-1 h-1 bg-muted-foreground rounded-full animate-bounce"></div>
//         </div>
//         <span>Processing your request...</span>
//       </div>
//     );
//   }

//   const jsonBlocks = parseJsonBlocks(children);

//   // If no JSON blocks found, render as regular markdown
//   if (jsonBlocks.length === 0) {
//     return (
//       <div className="prose prose-sm max-w-none">
//         <ReactMarkdown
//           remarkPlugins={[remarkGfm]}
//           components={markdownComponents}
//         >
//           {children}
//         </ReactMarkdown>
//       </div>
//     );
//   }

//   // Render content with JSON blocks replaced by components
//   const segments = [];
//   let lastIndex = 0;

//   for (const block of jsonBlocks) {
//     // Add text content before this JSON block
//     if (block.start > lastIndex) {
//       const textContent = children.substring(lastIndex, block.start).trim();
//       if (textContent) {
//         segments.push(
//           <div key={`text-${lastIndex}`} className="prose prose-sm max-w-none">
//             <ReactMarkdown
//               remarkPlugins={[remarkGfm]}
//               components={markdownComponents}
//             >
//               {textContent}
//             </ReactMarkdown>
//           </div>
//         );
//       }
//     }

//     // Add the appropriate component for this JSON block
//     if (block.type === "university_recommendations") {
//       segments.push(
//         <UniversityRecommendations
//           key={`rec-${block.start}`}
//           recommendations={block.data.data.recommendations}
//           profileSummary={block.data.data.profileSummary}
//         />
//       );
//     } else if (block.type === "university_info") {
//       segments.push(
//         <UniversityInfoCard
//           key={`uni-${block.start}`}
//           university={block.data.data.university}
//         />
//       );
//     }

//     lastIndex = block.end;
//   }

//   // Add any remaining text content after the last JSON block
//   if (lastIndex < children.length) {
//     const textContent = children.substring(lastIndex).trim();
//     if (textContent) {
//       segments.push(
//         <div key={`text-${lastIndex}`} className="prose prose-sm max-w-none">
//           <ReactMarkdown
//             remarkPlugins={[remarkGfm]}
//             components={markdownComponents}
//           >
//             {textContent}
//           </ReactMarkdown>
//         </div>
//       );
//     }
//   }

//   return <>{segments}</>;
// }
