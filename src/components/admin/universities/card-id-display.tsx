"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";

interface CardIdDisplayProps {
  sCardId: number | null | undefined;
  name: string;
}

export default function CardIdDisplay({ sCardId, name }: CardIdDisplayProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (sCardId) {
      navigator.clipboard.writeText(sCardId.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!sCardId) {
    return <span>{name}</span>;
  }

  return (
    <>
      <span>{name}</span>
      <button
        onClick={handleCopy}
        className="inline-flex items-center gap-1 px-2 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
        title="Click to copy S-Card ID"
      >
        <span className="font-mono text-xs">({sCardId})</span>
        {copied ? (
          <Check className="size-3 text-green-600" />
        ) : (
          <Copy className="size-3 text-gray-600" />
        )}
      </button>
    </>
  );
}