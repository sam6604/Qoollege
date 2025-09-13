'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

interface OllieLoaderProps {
  size?: number;
  speed?: number;
  className?: string;
  showBorder?: boolean;
}

export default function OllieLoader({ 
  size = 150, 
  speed = 400,
  className = '',
  showBorder = true 
}: OllieLoaderProps) {
  const [currentFrame, setCurrentFrame] = useState(1);
  const totalFrames = 9;

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentFrame(prev => (prev >= totalFrames ? 1 : prev + 1));
    }, speed);

    return () => clearInterval(interval);
  }, [speed]);

  return (
    <div className={`inline-block ${showBorder ? 'border-2 border-gray-400  p-0' : ''} ${className}`}>
      <Image
        src={`/assets/loader/ollie_${currentFrame.toString().padStart(2, '0')}.webp`}
        alt="Loading..."
        width={size}
        height={size}
        priority
        unoptimized
      />
    </div>
  );
}