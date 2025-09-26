"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BookOpen, Star, Sparkles, Search, Plus } from "lucide-react";
import type { essayPiq } from "@/types/essay-genie";

interface PIQListProps {
  piqs: essayPiq[];
  title: string;
  subtitle?: string;
  showSearch?: boolean;
  showAddButton?: boolean;
  onAddClick?: () => void;
  emptyStateTitle?: string;
  emptyStateDescription?: string;
  badgeText?: string;
  badgeIcon?: React.ReactNode;
}

export default function PIQList({
  piqs,
  title,
  subtitle,
  showSearch = true,
  showAddButton = false,
  onAddClick,
  emptyStateTitle = "No questions available yet",
  emptyStateDescription = "Check back later or explore other options",
  badgeText,
  badgeIcon = <Star className="h-5 w-5 text-primary" />,
}: PIQListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  // Filter PIQs based on search query (search in question, university name, and program name)
  const filteredPIQs = piqs.filter((piq) => {
    const query = searchQuery.toLowerCase();
    return (
      piq.question.toLowerCase().includes(query) ||
      (piq.universityName &&
        piq.universityName.toLowerCase().includes(query)) ||
      (piq.programName && piq.programName.toLowerCase().includes(query))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-4">
          {badgeText && (
            <div className="flex items-center gap-2">
              {badgeIcon}
              <span className="text-sm font-medium">{badgeText}</span>
            </div>
          )}
          {showAddButton && (
            <Button
              onClick={onAddClick}
              size="sm"
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Question
            </Button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      {showSearch && piqs.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search questions, universities, or programs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-4 h-9 rounded-sm"
          />
          {searchQuery && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => setSearchQuery("")}
              >
                Clear
              </Button>
            </div>
          )}
        </div>
      )}

      {/* PIQ List */}
      {piqs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3">
              <BookOpen className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="font-medium mb-1">{emptyStateTitle}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {emptyStateDescription}
            </p>
            {showAddButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={onAddClick}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                Add First Question
              </Button>
            )}
          </CardContent>
        </Card>
      ) : filteredPIQs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center">
            <Search className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-medium mb-1">No questions found</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Try searching for different keywords
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSearchQuery("")}
            >
              Clear Search
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {searchQuery && (
            <p className="text-sm text-muted-foreground mb-2">
              Found {filteredPIQs.length} question
              {filteredPIQs.length !== 1 ? "s" : ""} matching "{searchQuery}"
            </p>
          )}
          {filteredPIQs.map((piq, index) => (
            <div
              key={piq.id}
              className="group relative flex items-start gap-4 p-4 rounded-lg border hover:bg-muted/30 transition-all cursor-pointer"
              onClick={() => router.push(`/essay-genie/piq/${piq.id}`)}
            >
              {/* Question Number */}
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-500 text-white rounded-full flex items-center justify-center text-sm font-bold">
                  {index + 1}
                </div>
              </div>

              {/* Question Content */}
              <div className="flex-1 min-w-0">
                {/* University and Program Header */}
                {(piq.universityName || piq.programName) && (
                  <div className="mb-2">
                    <div className="flex items-center gap-2 text-xs">
                      {piq.universityId && piq.programId ? (
                        <div className="flex items-center gap-1">
                          <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                          <span className="font-medium text-blue-700">
                            {piq.universityName}
                          </span>
                          <span className="text-muted-foreground">•</span>
                          <span className="text-muted-foreground">
                            {piq.programName}
                          </span>
                        </div>
                      ) : piq.universityId ? (
                        <div className="flex items-center gap-1">
                          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                          <span className="font-medium text-green-700">
                            {piq.universityName}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                )}

                <p className="text-sm font-medium leading-relaxed mb-2 group-hover:text-primary transition-colors">
                  {piq.question}
                </p>

                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <BookOpen className="h-3 w-3" />
                    {piq.wordLimit} words
                  </span>
                  {!piq.universityId && !piq.programId && (
                    <span className="flex items-center gap-1">
                      <Star className="h-3 w-3" />
                      Common App
                    </span>
                  )}
                  {piq.ucq_generated && (
                    <div className="flex items-center gap-1 text-green-600">
                      <div className="w-1.5 h-1.5 bg-green-600 rounded-full"></div>
                      <span>In Progress</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action */}
              <div className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  size="sm"
                  variant={piq.ucq_generated ? "secondary" : "default"}
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/essay-genie/piq/${piq.id}`);
                  }}
                >
                  {piq.ucq_generated ? "Continue" : "Start"}
                  <Sparkles className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
