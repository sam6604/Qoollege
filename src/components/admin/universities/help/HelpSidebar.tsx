"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  X,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Book,
  ChevronRight,
  Eye,
  ListChecks,
  Wrench,
  HelpCircle,
  GripVertical
} from "lucide-react";
import { helpContent, type HelpTabKey, type HelpSection } from "@/lib/help-content";

interface HelpSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentTab: HelpTabKey;
  onWidthChange?: (width: number) => void;
}

const sectionIcons = {
  overview: Eye,
  guide: ListChecks,
  troubleshooting: Wrench,
  glossary: Book,
};

const sectionColors = {
  overview: "bg-blue-50 text-blue-700 border-blue-200",
  guide: "bg-green-50 text-green-700 border-green-200",
  troubleshooting: "bg-amber-50 text-amber-700 border-amber-200",
  glossary: "bg-purple-50 text-purple-700 border-purple-200",
};

export function HelpSidebar({ isOpen, onClose, currentTab, onWidthChange }: HelpSidebarProps) {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [width, setWidth] = useState(450);
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);

  const content = helpContent[currentTab];

  // Handle resize
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsResizing(true);
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const newWidth = window.innerWidth - e.clientX;
      const minWidth = 300;
      const maxWidth = Math.min(800, window.innerWidth * 0.6);

      if (newWidth >= minWidth && newWidth <= maxWidth) {
        setWidth(newWidth);
        onWidthChange?.(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, onWidthChange]);

  // Notify parent of width changes
  useEffect(() => {
    if (isOpen) {
      onWidthChange?.(width);
    } else {
      onWidthChange?.(0);
    }
  }, [isOpen, width, onWidthChange]);

  if (!content || !isOpen) {
    return null;
  }

  const toggleSection = (sectionTitle: string) => {
    const newExpanded = new Set(expandedSections);
    if (expandedSections.has(sectionTitle)) {
      newExpanded.delete(sectionTitle);
    } else {
      newExpanded.add(sectionTitle);
    }
    setExpandedSections(newExpanded);
    setActiveSection(sectionTitle);
  };

  const formatContent = (content: string) => {
    // Convert markdown-like formatting to JSX
    const lines = content.trim().split('\n');
    return lines.map((line, index) => {
      if (line.startsWith('**') && line.endsWith('**')) {
        // Bold headers
        return (
          <h4 key={index} className="font-semibold text-slate-800 mt-3 mb-1 first:mt-0">
            {line.slice(2, -2)}
          </h4>
        );
      } else if (line.startsWith('**') && line.includes('**:')) {
        // Glossary terms: **Term**: Description
        const colonIndex = line.indexOf('**:');
        if (colonIndex !== -1) {
          const term = line.slice(2, colonIndex);
          const description = line.slice(colonIndex + 3).trim();
          return (
            <div key={index} className="mb-3">
              <dt className="font-semibold text-slate-800 mb-1">{term}</dt>
              <dd className="text-sm text-slate-700 ml-4">{description}</dd>
            </div>
          );
        }
      } else if (line.startsWith('• ')) {
        // Bullet points with emoji/icon support
        const bulletContent = line.slice(2);
        return (
          <div key={index} className="flex items-start gap-2 mb-1 ml-2">
            <div className="w-1 h-1 rounded-full bg-slate-400 mt-2 flex-shrink-0" />
            <span className="text-sm text-slate-700">{bulletContent}</span>
          </div>
        );
      } else if (line.startsWith('→ ')) {
        // Solution steps
        return (
          <div key={index} className="flex items-start gap-2 mb-1 ml-4">
            <ChevronRight className="h-3 w-3 text-green-600 mt-0.5 flex-shrink-0" />
            <span className="text-sm text-slate-700">{line.slice(2)}</span>
          </div>
        );
      } else if (line.trim() === '') {
        // Empty lines
        return <div key={index} className="h-2" />;
      } else {
        // Regular text
        return (
          <p key={index} className="text-sm text-slate-700 mb-2">
            {line}
          </p>
        );
      }
    });
  };

  return (
    <div
      ref={sidebarRef}
      className="fixed top-0 right-0 h-screen bg-white border-l border-slate-200 shadow-xl z-50 flex"
      style={{ width: `${width}px` }}
    >
      {/* Resize Handle */}
      <div
        className="w-1 bg-slate-200 hover:bg-slate-300 cursor-col-resize flex items-center justify-center group transition-colors"
        onMouseDown={handleMouseDown}
      >
        <GripVertical className="h-4 w-4 text-slate-400 group-hover:text-slate-600" />
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="p-6 pb-4 border-b bg-slate-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <BookOpen className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">
                  {content.tabName} Help
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Get help with managing {content.tabName.toLowerCase()}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Quick Overview */}
        <div className="p-6 pb-4 bg-blue-25 border-b">
          <div className="flex items-start gap-3">
            <Lightbulb className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-medium text-blue-900 mb-2">Quick Overview</h3>
              <p className="text-sm text-blue-800 leading-relaxed">
                {content.quickOverview}
              </p>
            </div>
          </div>
        </div>

        {/* Help Sections */}
        <ScrollArea className="flex-1">
          <div className="p-6 space-y-4">
            {content.sections.map((section, index) => {
              const Icon = sectionIcons[section.type];
              const isExpanded = expandedSections.has(section.title);

              return (
                <div key={index} className="border rounded-lg overflow-hidden">
                  <Button
                    variant="ghost"
                    onClick={() => toggleSection(section.title)}
                    className="w-full p-4 h-auto justify-start hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3 w-full">
                      <div className={`p-2 rounded-md border ${sectionColors[section.type]}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 text-left">
                        <div className="font-medium text-slate-900">{section.title}</div>
                        <Badge variant="outline" className="mt-1 text-xs">
                          {section.type}
                        </Badge>
                      </div>
                      <ChevronRight
                        className={`h-4 w-4 text-slate-400 transition-transform ${
                          isExpanded ? 'rotate-90' : ''
                        }`}
                      />
                    </div>
                  </Button>

                  {isExpanded && (
                    <div className="p-4 pt-0 border-t bg-slate-25">
                      <div className="space-y-2">
                        {formatContent(section.content)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="p-6 pt-4 border-t bg-slate-50">
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <HelpCircle className="h-4 w-4" />
            <span>Still need help? Contact support for personalized assistance.</span>
          </div>
        </div>
      </div>
    </div>
  );
}