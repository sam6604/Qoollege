"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

interface UniversityBannerProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  fill?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
  children?: React.ReactNode; // For overlays
}

export function UniversityBanner({
  src,
  alt,
  className,
  fallbackClassName,
  fill = true,
  priority = false,
  unoptimized = true, // Use unoptimized by default for external banner images
  children,
}: UniversityBannerProps) {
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
      <div className={cn("relative w-full", fallbackClassName)}>
        {/* Modern gradient fallback */}
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 opacity-90"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-white/10"></div>
        
        {/* Animated background pattern */}
        <div className="absolute inset-0">
          <div className="absolute top-10 left-10 w-32 h-32 bg-white/10 rounded-full blur-xl animate-pulse"></div>
          <div className="absolute top-20 right-20 w-24 h-24 bg-white/10 rounded-full blur-lg animate-pulse delay-300"></div>
          <div className="absolute bottom-20 left-1/3 w-40 h-40 bg-white/10 rounded-full blur-2xl animate-pulse delay-700"></div>
        </div>
        
        {/* Centered university icon and text */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <div className="w-20 h-20 mx-auto mb-4 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
              <GraduationCap className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-white text-lg font-semibold opacity-90">Campus View</h2>
            <p className="text-white/70 text-sm">Image not available</p>
          </div>
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <Image
        src={src}
        alt={alt}
        fill={fill}
        className={cn("object-cover", className)}
        onError={handleError}
        onLoad={handleLoad}
        priority={priority}
        unoptimized={unoptimized}
      />
      {children}
    </div>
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