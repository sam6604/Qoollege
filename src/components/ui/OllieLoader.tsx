'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

interface OllieLoaderProps {
  size?: number;
  speed?: number;
  className?: string;
  showBorder?: boolean;
  variation?: 'default' | 'genie';
}

export default function OllieLoader({ 
  size = 150, 
  speed = 400,
  className = '',
  showBorder = true,
  variation = 'default'
}: OllieLoaderProps) {
  const [currentFrame, setCurrentFrame] = useState(1);
  const totalFrames = 9;

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentFrame(prev => (prev >= totalFrames ? 1 : prev + 1));
    }, speed);

    return () => clearInterval(interval);
  }, [speed]);

  const imagePath = variation === 'genie' 
    ? `/assets/loader-genie/ollie_${currentFrame.toString().padStart(3, '0')}.webp`
    : `/assets/loader/ollie_${currentFrame.toString().padStart(3, '0')}.webp`;

  return (
    <div className={`inline-block ${showBorder ? 'border-2 border-gray-400  p-0' : ''} ${className}`}>
      <Image
        src={imagePath}
        alt="Loading..."
        width={size}
        height={size}
        priority
        unoptimized
      />
    </div>
  );
}