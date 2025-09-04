"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

interface UniversityLogoProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  size?: number;
  fill?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
}

export function UniversityLogo({
  src,
  alt,
  className,
  fallbackClassName,
  size = 48,
  fill = false,
  priority = false,
  unoptimized = true, // Use unoptimized by default for external logos
}: UniversityLogoProps) {
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const handleError = useCallback(() => {
    setHasError(true);
    setIsLoading(false);
  }, []);

  const handleLoad = useCallback(() => {
    setIsLoading(false);
  }, []);

  // Show fallback if no src, has error, or src is invalid
  const shouldShowFallback = !src || hasError || !isValidUrl(src);

  if (shouldShowFallback) {
    return (
      <div className={cn(
        "flex items-center justify-center bg-gradient-to-br from-primary/10 to-secondary/10",
        fallbackClassName
      )}>
        <GraduationCap className="h-6 w-6 text-primary/70" />
      </div>
    );
  }

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        className={cn("object-contain", className)}
        onError={handleError}
        onLoad={handleLoad}
        priority={priority}
        unoptimized={unoptimized}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={cn("object-contain", className)}
      onError={handleError}
      onLoad={handleLoad}
      priority={priority}
      unoptimized={unoptimized}
    />
  );
}

function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}