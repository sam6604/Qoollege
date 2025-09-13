'use client';

import { useState } from 'react';
import OllieLoader from '@/components/ui/OllieLoader';

export default function LoaderDemo() {
  const [size, setSize] = useState(150);
  const [speed, setSpeed] = useState(400);
  const [showBorder, setShowBorder] = useState(true);

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-center mb-8">Ollie Loader Demo</h1>
        
        <div className="bg-white rounded-lg shadow-lg p-8 mb-8">
          <div className="text-center mb-8">
            <OllieLoader size={size} speed={speed} showBorder={showBorder} />
          </div>
          
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Size: {size}px
              </label>
              <input
                type="range"
                min="50"
                max="300"
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Speed: {speed}ms per frame
              </label>
              <input
                type="range"
                min="50"
                max="500"
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            
            <div className="flex items-center">
              <input
                type="checkbox"
                id="showBorder"
                checked={showBorder}
                onChange={(e) => setShowBorder(e.target.checked)}
                className="mr-2"
              />
              <label htmlFor="showBorder" className="text-sm font-medium text-gray-700">
                Show Border
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <h3 className="text-lg font-semibold mb-4">Small</h3>
            <OllieLoader size={60} speed={150} showBorder />
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <h3 className="text-lg font-semibold mb-4">Medium</h3>
            <OllieLoader size={120} speed={200} showBorder />
          </div>
          
          <div className="bg-white rounded-lg shadow-lg p-6 text-center">
            <h3 className="text-lg font-semibold mb-4">Large</h3>
            <OllieLoader size={180} speed={250} showBorder />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6 mt-8">
          <h3 className="text-lg font-semibold mb-4">Usage Examples</h3>
          <div className="bg-gray-100 p-4 rounded-lg">
            <pre className="text-sm text-gray-800">
{`// Basic usage
<OllieLoader />

// Custom size and speed
<OllieLoader size={150} speed={100} />

// With border
<OllieLoader size={80} speed={200} showBorder />

// With custom className
<OllieLoader size={80} speed={200} className="mx-auto" />`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}