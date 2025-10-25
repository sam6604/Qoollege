import Link from "next/link";
import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const NonMemoizedMarkdown = ({ children }: { children: string }) => {
  const components = {
    // Headings with proper hierarchy and spacing
    h1: ({ node, children, ...props }: any) => (
      <h1 className="text-2xl font-bold mt-6 mb-4 first:mt-0" {...props}>
        {children}
      </h1>
    ),
    h2: ({ node, children, ...props }: any) => (
      <h2 className="text-xl font-semibold mt-5 mb-3 first:mt-0" {...props}>
        {children}
      </h2>
    ),
    h3: ({ node, children, ...props }: any) => (
      <h3 className="text-lg font-semibold mt-4 mb-2 first:mt-0" {...props}>
        {children}
      </h3>
    ),
    h4: ({ node, children, ...props }: any) => (
      <h4 className="text-base font-semibold mt-3 mb-2 first:mt-0" {...props}>
        {children}
      </h4>
    ),
    h5: ({ node, children, ...props }: any) => (
      <h5 className="text-sm font-semibold mt-3 mb-2 first:mt-0" {...props}>
        {children}
      </h5>
    ),
    h6: ({ node, children, ...props }: any) => (
      <h6 className="text-sm font-medium mt-3 mb-2 first:mt-0" {...props}>
        {children}
      </h6>
    ),

    // Paragraphs with proper spacing
    p: ({ node, children, ...props }: any) => (
      <p
        className="mb-4 last:mb-0 leading-relaxed break-words max-w-full"
        {...props}
      >
        {children}
      </p>
    ),

    // Code blocks and inline code
    code: ({ node, inline, className, children, ...props }: any) => {
      const match = /language-(\w+)/.exec(className || "");
      return !inline && match ? (
        <pre
          {...props}
          className={`${className} text-sm w-full max-w-full overflow-x-auto bg-muted border rounded-lg p-4 my-4 whitespace-pre-wrap break-words`}
        >
          <code className={match[1]}>{children}</code>
        </pre>
      ) : (
        <code
          className={`${className} text-sm bg-muted px-1.5 py-0.5 rounded font-mono break-words`}
          {...props}
        >
          {children}
        </code>
      );
    },

    // Lists with proper styling and spacing
    ol: ({ node, children, ...props }: any) => (
      <ol className="list-decimal list-outside ml-6 mb-4 space-y-1" {...props}>
        {children}
      </ol>
    ),
    ul: ({ node, children, ...props }: any) => (
      <ul className="list-disc list-outside ml-6 mb-4 space-y-1" {...props}>
        {children}
      </ul>
    ),
    li: ({ node, children, ...props }: any) => (
      <li className="leading-relaxed break-words max-w-full" {...props}>
        {children}
      </li>
    ),

    // Text emphasis
    strong: ({ node, children, ...props }: any) => (
      <strong className="font-semibold" {...props}>
        {children}
      </strong>
    ),
    em: ({ node, children, ...props }: any) => (
      <em className="italic" {...props}>
        {children}
      </em>
    ),

    // Links
    a: ({ node, children, href, ...props }: any) => {
      const isInternal = href?.startsWith("/");
      const isExternal = href?.startsWith("http");

      return (
        <Link
          href={href || "#"}
          className="text-primary hover:text-primary/80 underline underline-offset-2 hover:underline-offset-1 transition-all"
          target={isInternal ? "_self" : "_blank"}
          rel={isExternal ? "noreferrer noopener" : undefined}
          {...props}
        >
          {children}
        </Link>
      );
    },

    // Blockquotes
    blockquote: ({ node, children, ...props }: any) => (
      <blockquote
        className="border-l-4 border-muted-foreground/30 pl-4 my-4 italic text-muted-foreground"
        {...props}
      >
        {children}
      </blockquote>
    ),

    // Horizontal rule
    hr: ({ node, ...props }: any) => (
      <hr className="my-6 border-border" {...props} />
    ),

    // Tables
    table: ({ node, children, ...props }: any) => (
      <div className="overflow-x-auto my-4">
        <table
          className="min-w-full border-collapse border border-border"
          {...props}
        >
          {children}
        </table>
      </div>
    ),
    thead: ({ node, children, ...props }: any) => (
      <thead className="bg-muted" {...props}>
        {children}
      </thead>
    ),
    tbody: ({ node, children, ...props }: any) => (
      <tbody {...props}>{children}</tbody>
    ),
    tr: ({ node, children, ...props }: any) => (
      <tr className="border-b border-border" {...props}>
        {children}
      </tr>
    ),
    th: ({ node, children, ...props }: any) => (
      <th
        className="border border-border px-3 py-2 text-left font-semibold"
        {...props}
      >
        {children}
      </th>
    ),
    td: ({ node, children, ...props }: any) => (
      <td className="border border-border px-3 py-2" {...props}>
        {children}
      </td>
    ),

    // Strikethrough (from remarkGfm)
    del: ({ node, children, ...props }: any) => (
      <del className="line-through text-muted-foreground" {...props}>
        {children}
      </del>
    ),
  };

  return (
    <div className="prose prose-sm max-w-none min-w-0 break-words [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_*]:max-w-full [&_*]:overflow-wrap-anywhere">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
};

export const Markdown = memo(
  NonMemoizedMarkdown,
  (prevProps, nextProps) => prevProps.children === nextProps.children
);
