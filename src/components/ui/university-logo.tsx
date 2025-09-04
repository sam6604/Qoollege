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
  variant?: 'default' | 'profile' | 'card';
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
  variant = 'default',
}: UniversityLogoProps) {
  const [hasError, setHasError] = useState(false);

  const handleError = useCallback(() => {
    setHasError(true);
  }, []);

  const handleLoad = useCallback(() => {
    // Image loaded successfully
  }, []);

  // Show fallback if no src, has error, or src is invalid
  const shouldShowFallback = !src || hasError || !isValidUrl(src);

  if (shouldShowFallback) {
    const getVariantStyles = () => {
      switch (variant) {
        case 'profile':
          return "flex items-center justify-center bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 opacity-90";
        case 'card':
          return "flex items-center justify-center bg-gradient-to-br from-primary/10 to-secondary/10";
        case 'default':
        default:
          return "flex items-center justify-center bg-gradient-to-br from-primary/10 to-secondary/10";
      }
    };

    const getIconStyles = () => {
      switch (variant) {
        case 'profile':
          return "h-8 w-8 text-white/90";
        case 'card':
        case 'default':
        default:
          return "h-6 w-6 text-primary/70";
      }
    };

    return (
      <div className={cn(getVariantStyles(), fallbackClassName)}>
        <GraduationCap className={getIconStyles()} />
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