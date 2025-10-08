"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface UniversityImageProps {
  src: string | null;
  alt: string;
  width: number;
  height: number;
  className?: string;
  fallbackText?: string;
  onError?: () => void;
}

export function UniversityImage({
  src,
  alt,
  width,
  height,
  className,
  fallbackText,
  onError,
}: UniversityImageProps) {
  const [isError, setIsError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const handleError = () => {
    setIsError(true);
    setIsLoading(false);
    onError?.();
  };

  const handleLoad = () => {
    setIsLoading(false);
  };

  // Check if URL is valid before attempting to load
  const isValidUrl = src && src.trim() !== "" && src !== "http://" && src !== "https://";

  if (!isValidUrl || isError) {
    return (
      <div
        className={cn(
          "flex items-center justify-center text-xs text-gray-500 border border-gray-200 rounded bg-gray-50",
          className
        )}
        style={{ width, height }}
      >
        {fallbackText || (src ? "Image unavailable" : "No image")}
      </div>
    );
  }

  return (
    <div className="relative" style={{ width, height }}>
      {isLoading && (
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center text-xs text-gray-500 border border-gray-200 rounded bg-gray-50",
            className
          )}
        >
          Loading...
        </div>
      )}
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        className={cn(className, isLoading && "opacity-0")}
        onError={handleError}
        onLoad={handleLoad}
        unoptimized={process.env.NODE_ENV === 'development'} // Disable optimization in dev to prevent 404 logs
      />
    </div>
  );
}