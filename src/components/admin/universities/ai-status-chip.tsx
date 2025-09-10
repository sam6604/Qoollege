"use client";

import { useState } from "react";

interface AIStatusChipProps {
  aiStatus: 'pending' | 'complete';
  hasAcademicExceptions: boolean;
  hasPricingExceptions: boolean;
  hasProgramExceptions: boolean;
  exceptions?: {
    academic?: string[];
    pricing?: string[];
    program?: string[];
  };
}

export default function AIStatusChip({
  aiStatus,
  hasAcademicExceptions,
  hasPricingExceptions,
  hasProgramExceptions,
  exceptions
}: AIStatusChipProps) {
  const [showExceptions, setShowExceptions] = useState(false);
  const hasExceptions = hasAcademicExceptions || hasPricingExceptions || hasProgramExceptions;

  return (
    <>
      {aiStatus === 'complete' ? (
        <button 
          className="text-sm bg-green-100 text-green-800 px-3 py-1 rounded-full border border-green-200 hover:bg-green-200 transition-colors cursor-pointer"
          onClick={() => setShowExceptions(!showExceptions)}
          title="Click to view AI completion details"
        >
          🤖 ✅ Complete {hasExceptions && '⚠️'}
        </button>
      ) : (
        <button 
          className="text-sm bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full border border-yellow-200 hover:bg-yellow-200 transition-colors cursor-pointer"
          onClick={() => setShowExceptions(!showExceptions)}
          title="Click to view AI completion details"
        >
          🤖 ⏳ Pending {hasExceptions && '⚠️'}
        </button>
      )}

      {/* Exception Details Dropdown */}
      {showExceptions && (
        <div className="absolute top-12 left-0 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4 min-w-[300px]">
          <div className="flex justify-between items-center mb-3">
            <h4 className="font-semibold text-sm">AI Completion Details</h4>
            <button 
              onClick={() => setShowExceptions(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>
          
          {hasExceptions ? (
            <div className="space-y-2">
              {hasAcademicExceptions && (
                <div className="text-xs bg-orange-50 text-orange-800 p-2 rounded border border-orange-200">
                  <strong>⚠️ Academic Data Issues:</strong>
                  <ul className="mt-1 ml-4 list-disc">
                    <li>SAT minimum score not available</li>
                    <li>ACT minimum score not available</li>
                    <li>CGPA minimum not available</li>
                  </ul>
                </div>
              )}
              
              {hasPricingExceptions && (
                <div className="text-xs bg-orange-50 text-orange-800 p-2 rounded border border-orange-200">
                  <strong>⚠️ Pricing Data Issues:</strong>
                  <ul className="mt-1 ml-4 list-disc">
                    <li>Annual fees system detected but no per-credit pricing</li>
                  </ul>
                </div>
              )}
              
              {hasProgramExceptions && (
                <div className="text-xs bg-orange-50 text-orange-800 p-2 rounded border border-orange-200">
                  <strong>⚠️ Program Credit Issues:</strong>
                  <ul className="mt-1 ml-4 list-disc">
                    <li>Some programs missing credit requirements</li>
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-gray-600">No exceptions found during AI processing</p>
          )}
        </div>
      )}
    </>
  );
}