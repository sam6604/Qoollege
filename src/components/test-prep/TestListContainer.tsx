"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getMyTests, createTest, submitTest } from "./api";
import toast from "react-hot-toast";
import type {
  TestWithUserData,
  TestsWithUserDataPublic,
} from "@/types/test-prep";
import type { Subject } from "@/types/test-prep";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import { tryCatch } from "@/lib/try-catch";
import { parseBackendTimestamp } from "@/lib/utils";
import InstructionsContent from "./InstructionsContent";
import { UpgradePopup } from "@/components/ui/upgrade-popup";
import {
  Keyboard,
  Crown,
  Sparkles,
  Calendar,
  ChevronDown,
  Loader2,
  Clock,
} from "lucide-react";

const PAGE_SIZE = 10;

export default function TestListContainer() {
  const router = useRouter();
  const { data: session } = useSession();

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<
    TestsWithUserDataPublic,
    Error,
    TestsWithUserDataPublic,
    string[],
    number
  >({
    queryKey: ["my-tests", "sat"],
    queryFn: ({ pageParam = 0 }) =>
      getMyTests({
        test_type: "sat",
        skip: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const totalLoaded = allPages.reduce(
        (sum, page) => sum + page.data.length,
        0
      );
      return totalLoaded < lastPage.count ? totalLoaded : undefined;
    },
    initialPageParam: 0,
    staleTime: 30_000,
  });

  const [isStartDialogOpen, setIsStartDialogOpen] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>(["ebrw", "math"]);
  const [isCreating, setIsCreating] = useState(false);
  const submittedIdsRef = useRef<Set<string>>(new Set());
  // Track expired tests locally for immediate UI updates
  const [expiredTestIds, setExpiredTestIds] = useState<Set<string>>(new Set());

  const isPaid = session?.user?.isActive;
  const isFree = !isPaid;
  const freeTestLimit = 3;

  // Flatten all tests from all pages
  const allTests = useMemo(() => {
    return (
      (data as any)?.pages?.flatMap(
        (page: TestsWithUserDataPublic) => page.data
      ) || []
    );
  }, [data]);

  const testCount = allTests.length;
  const totalCount = (data as any)?.pages?.[0]?.count || 0;
  const freeTestsRemaining = Math.max(0, freeTestLimit - testCount);
  const hasReachedFreeLimit = isFree && testCount >= freeTestLimit;

  // Helper function to convert UTC timestamp to local timezone
  const formatDateInLocalTimezone = (timestamp: string) => {
    return format(parseBackendTimestamp(timestamp), "MMM d, yyyy - hh:mm a");
  };

  // Helper function to get month key in local timezone
  const getMonthKeyInLocalTimezone = (timestamp: string) => {
    return format(parseBackendTimestamp(timestamp), "MMMM yyyy");
  };

  // Group tests by month
  const groupedTests = useMemo(() => {
    const groups: { [key: string]: TestWithUserData[] } = {};

    allTests.forEach((test: TestWithUserData) => {
      const monthKey = getMonthKeyInLocalTimezone(test.created_at);

      if (!groups[monthKey]) {
        groups[monthKey] = [];
      }
      groups[monthKey].push(test);
    });

    // Sort groups by date (latest first)
    const sortedGroups: {
      month: string;
      tests: TestWithUserData[];
      date: Date;
    }[] = [];
    Object.entries(groups).forEach(([month, tests]) => {
      // Sort tests within each month by creation date (latest first)
      const sortedTests = tests.sort((a, b) => {
        const dateA = parseBackendTimestamp(a.created_at);
        const dateB = parseBackendTimestamp(b.created_at);
        return dateB.getTime() - dateA.getTime();
      });
      const date = parseBackendTimestamp(sortedTests[0].created_at);
      sortedGroups.push({ month, tests: sortedTests, date });
    });

    return sortedGroups.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [allTests]);

  const errorMessage = useMemo(() => {
    if (!error) return null;
    if (error instanceof Error) return error.message;
    try {
      return JSON.stringify(error);
    } catch {
      return "Something went wrong while loading your tests.";
    }
  }, [error]);

  const toggleSubject = (sub: Subject) => {
    setSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const handleStartTest = async () => {
    if (subjects.length === 0) return;
    setIsCreating(true);
    const { data: created, error } = await tryCatch(createTest({ subjects }));
    setIsCreating(false);
    if (error || !created) return;
    setIsStartDialogOpen(false);
    router.push(`/test-prep/${created.id}/test`);
  };

  // Check if a test has actually expired (time has run out)
  const hasTimeExpired = (t: TestWithUserData): boolean => {
    // Only check for timed tests (not practice mode)
    if (t.is_practice_mode) return false;
    
    // Must have started and have a duration
    if (!t.started_at || !t.total_duration || t.total_duration === 0) {
      return false;
    }
    
    try {
      const startedAt = parseBackendTimestamp(t.started_at);
      const now = new Date();
      const elapsedSeconds = Math.floor((now.getTime() - startedAt.getTime()) / 1000);
      
      // Safety check: Only apply if test duration is longer than 2 minutes
      // For shorter tests (like 1 minute for testing), allow immediate expiry detection
      if (t.total_duration > 120 && elapsedSeconds < 120) {
        return false; // Don't consider long tests expired if less than 2 minutes have passed
      }
      
      // Check if time has actually exceeded duration
      return elapsedSeconds >= t.total_duration;
    } catch (error) {
      // If we can't parse the timestamp, don't consider expired
      console.error(`[hasTimeExpired] Test ${t.id}: Error parsing timestamp:`, error);
      return false;
    }
  };

  const isTestExpired = (t: TestWithUserData) => {
    // Check if status is explicitly "expired" OR if time has run out for "in_progress" tests
    if (t.user_status === "expired") {
      return hasTimeExpired(t);
    }
    
    // Also check if an "in_progress" test has actually expired
    if (t.user_status === "in_progress") {
      return hasTimeExpired(t);
    }
    
    return false;
  };

  // Auto-submit any expired in-progress tests and poll for updates
  useEffect(() => {
    if (!allTests || allTests.length === 0) return;
    
    let cancelled = false;
    
    const checkAndSubmitExpiredTests = async () => {
      if (cancelled) return;
      
      // Find tests that are expired (either marked as expired or time has run out)
      const expired = allTests.filter((t: TestWithUserData) => {
        // Only auto-submit timed tests (not practice mode)
        if (t.is_practice_mode) return false;
        // Skip if already submitted
        if (submittedIdsRef.current.has(t.id)) return false;
        return isTestExpired(t);
      });
      
      // Update UI immediately for expired tests (before server submission)
      if (expired.length > 0) {
        setExpiredTestIds((prev) => {
          const newSet = new Set(prev);
          expired.forEach((t: TestWithUserData) => newSet.add(t.id));
          return newSet;
        });
      }
      
      if (expired.length === 0) return;

      for (const t of expired) {
        if (submittedIdsRef.current.has(t.id)) continue;
        submittedIdsRef.current.add(t.id);
        
        const { error } = await tryCatch(submitTest(t.id));
        if (error) {
          // keep it marked to avoid infinite retry loops during this session
          console.error(`Failed to auto-submit test ${t.id}:`, error);
        }
        
        if (!cancelled) {
          // Refresh list to reflect completed status from server
          refetch();
        }
      }
    };
    
    // Check immediately
    checkAndSubmitExpiredTests();
    
    // Poll every 5 seconds to check for newly expired tests
    const interval = setInterval(() => {
      if (!cancelled) {
        checkAndSubmitExpiredTests();
      }
    }, 5000); // Check every 5 seconds

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [allTests, refetch]);

  // Helper function to calculate time remaining for in-progress tests
  const calculateTimeRemaining = useMemo(
    () => (test: TestWithUserData) => {
      if (!test?.started_at || test.user_status !== "in_progress") {
        return null;
      }

      const startedAt = parseBackendTimestamp(test.started_at);
      const now = new Date();
      const elapsedMs = now.getTime() - startedAt.getTime();
      const elapsedSeconds = Math.floor(elapsedMs / 1000);
      const remainingSeconds = Math.max(
        0,
        test.total_duration - elapsedSeconds
      );

      return remainingSeconds;
    },
    []
  );

  // Helper function to format time remaining
  const formatTimeRemaining = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  };

  // Component for countdown timer
  const CountdownTimer = ({ test }: { test: TestWithUserData }) => {
    const [timeRemaining, setTimeRemaining] = useState<number | null>(() =>
      calculateTimeRemaining(test)
    );
    const intervalRef = useRef<NodeJS.Timeout | null>(null);
    const refreshCalledRef = useRef(false);
    const testIdRef = useRef(test.id);

    useEffect(() => {
      // Clean up any existing interval
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      // Reset refresh flag if test ID changes
      if (testIdRef.current !== test.id) {
        testIdRef.current = test.id;
        refreshCalledRef.current = false;
      }

      if (test.user_status !== "in_progress" || !test.started_at) {
        setTimeRemaining(null);
        return;
      }

      // Update immediately when component mounts or test changes
      const updateTimeRemaining = () => {
        const remaining = calculateTimeRemaining(test);
        setTimeRemaining(remaining);

        // If time is up, refetch to update status (only once per test)
        if (remaining === 0 && !refreshCalledRef.current) {
          refreshCalledRef.current = true;
          refetch();
        }
      };

      updateTimeRemaining();
      intervalRef.current = setInterval(updateTimeRemaining, 1000);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      };
    }, [test.id, test.started_at, test.user_status, test.total_duration, refetch]);

    if (timeRemaining === null || timeRemaining === 0) {
      return null;
    }

    const isUrgent = timeRemaining < 300; // Less than 5 minutes
    const isCritical = timeRemaining < 60; // Less than 1 minute

    return (
      <div
        className={`flex items-center gap-2 text-sm p-2 rounded-md border ${
          isCritical
            ? "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800"
            : isUrgent
              ? "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800"
              : "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800"
        }`}
      >
        <Clock
          className={`h-4 w-4 ${
            isCritical
              ? "text-red-600 dark:text-red-400"
              : isUrgent
                ? "text-amber-600 dark:text-amber-400"
                : "text-blue-600 dark:text-blue-400"
          }`}
        />
        <span
          className={`font-medium ${
            isCritical
              ? "text-red-700 dark:text-red-300"
              : isUrgent
                ? "text-amber-700 dark:text-amber-300"
                : "text-blue-700 dark:text-blue-300"
          }`}
        >
          Time left: {formatTimeRemaining(timeRemaining)}
        </span>
      </div>
    );
  };

  const StartTestDialog = (
    <Dialog open={isStartDialogOpen} onOpenChange={setIsStartDialogOpen}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-lg">
            Ready to start your SAT practice?
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {/* Friendly overview */}
          <div className="text-sm text-muted-foreground">
            A focused mini test to warm up your skills. Pick your subjects, read
            quick tips, and you are good to go.
          </div>

          {/* Subjects selection */}
          <div className="space-y-3">
            <div className="text-sm font-medium">Choose subjects</div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ebrw"
                  checked={subjects.includes("ebrw")}
                  onCheckedChange={() => toggleSubject("ebrw")}
                />
                <Label htmlFor="ebrw">EBRW</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="math"
                  checked={subjects.includes("math")}
                  onCheckedChange={() => toggleSubject("math")}
                />
                <Label htmlFor="math">Math</Label>
              </div>
            </div>
            <div className="text-xs text-muted-foreground bg-muted p-2 rounded-md border border-border">
              More practice modes coming soon: timed sections, difficulty goals,
              and targeted drills.
            </div>
          </div>

          {/* Instructions and shortcuts */}
          <div className="space-y-3">
            <InstructionsContent testMode="timed" />
            <div className="rounded-md border p-3">
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <Keyboard className="h-4 w-4" /> Shortcuts
              </div>
              <ul className="text-sm space-y-2">
                <li className="flex items-center justify-between">
                  <span>Previous question</span>
                  <kbd className="px-2 py-0.5 rounded border bg-muted">←</kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span>Next question</span>
                  <kbd className="px-2 py-0.5 rounded border bg-muted">→</kbd>
                </li>
                <li className="flex items-center justify-between">
                  <span>Select option</span>
                  <span className="inline-flex gap-1">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <kbd
                        key={i}
                        className="px-2 py-0.5 rounded border bg-muted"
                      >
                        {i + 1}
                      </kbd>
                    ))}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Flag / Unflag</span>
                  <kbd className="px-2 py-0.5 rounded border bg-muted">F</kbd>
                </li>
              </ul>
              <div className="text-xs text-muted-foreground mt-2">
                Your answers save automatically. The timer will auto-submit when
                it ends.
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <Button
              onClick={handleStartTest}
              disabled={subjects.length === 0 || isCreating}
            >
              {isCreating ? "Starting..." : "Start Test"}
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsStartDialogOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );

  const PlanBanner = (
    <div className="space-y-2">
      {isPaid ? (
        <Card className="border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/20 dark:to-green-950/20 dark:border-emerald-800">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 p-2 bg-emerald-100 dark:bg-emerald-900/50 rounded-lg">
                <Crown className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-emerald-900 dark:text-emerald-100 mb-1">
                  Premium Access Active
                </h3>
                <p className="text-sm text-emerald-700 dark:text-emerald-300">
                  Enjoy unlimited full-length SAT tests, detailed analytics, and
                  smart review features.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card
          className={`border transition-colors ${
            hasReachedFreeLimit
              ? "border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 dark:border-amber-800"
              : "border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 dark:border-blue-800"
          }`}
        >
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div
                className={`flex-shrink-0 p-2 rounded-lg ${
                  hasReachedFreeLimit
                    ? "bg-amber-100 dark:bg-amber-900/50"
                    : "bg-blue-100 dark:bg-blue-900/50"
                }`}
              >
                <Sparkles
                  className={`h-5 w-5 ${
                    hasReachedFreeLimit
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-blue-600 dark:text-blue-400"
                  }`}
                />
              </div>
              <div className="flex-1">
                <h3
                  className={`font-semibold mb-1 ${
                    hasReachedFreeLimit
                      ? "text-amber-900 dark:text-amber-100"
                      : "text-blue-900 dark:text-blue-100"
                  }`}
                >
                  {hasReachedFreeLimit
                    ? "Ready to unlock more?"
                    : "Free Trial Active"}
                </h3>
                <p
                  className={`text-sm mb-3 ${
                    hasReachedFreeLimit
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-blue-700 dark:text-blue-300"
                  }`}
                >
                  {hasReachedFreeLimit
                    ? "You've completed your 3 free mini tests! Upgrade to access unlimited full-length tests and advanced insights."
                    : `You have ${freeTestsRemaining} free mini test${freeTestsRemaining !== 1 ? "s" : ""} remaining. Experience our SAT prep platform!`}
                </p>
                {hasReachedFreeLimit && (
                  <Button
                    size="sm"
                    onClick={() => setIsUpgradeOpen(true)}
                    className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white border-0"
                  >
                    <Crown className="h-4 w-4 mr-2" />
                    Upgrade Now
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Test Prep</h1>
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx}>
              <CardHeader>
                <Skeleton className="h-5 w-40" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-56" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-32" />
                <div className="flex gap-2 pt-2">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-20" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Test Prep</h1>
          <Button onClick={() => setIsStartDialogOpen(true)}>
            Start New Test
          </Button>
        </div>
        {StartTestDialog}
        <Alert variant="destructive">
          <AlertTitle>Unable to load your tests</AlertTitle>
          <AlertDescription>
            {errorMessage ||
              "Please try again. If the problem persists, contact support."}
          </AlertDescription>
          <div className="mt-3 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              {isFetching ? "Retrying..." : "Retry"}
            </Button>
            <Link href="/help">
              <Button variant="ghost" size="sm">
                Get help
              </Button>
            </Link>
          </div>
        </Alert>
        <UpgradePopup
          isOpen={isUpgradeOpen}
          onClose={() => setIsUpgradeOpen(false)}
        />
      </div>
    );
  }

  // Empty state
  if (allTests.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">Test Prep</h1>
          {hasReachedFreeLimit ? (
            <div className="flex items-center gap-2">
              <Button disabled>Start New Test</Button>
              <Button onClick={() => setIsUpgradeOpen(true)}>Upgrade</Button>
            </div>
          ) : (
            <Button onClick={() => setIsStartDialogOpen(true)}>
              Start New Test
            </Button>
          )}
        </div>
        {StartTestDialog}
        <UpgradePopup
          isOpen={isUpgradeOpen}
          onClose={() => setIsUpgradeOpen(false)}
        />
        {PlanBanner}
        <Card className="text-center py-10">
          <CardHeader>
            <CardTitle className="text-lg">No tests yet</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              {isPaid
                ? "Create your first full-length SAT practice test and track your progress."
                : "Create your first mini test to get started. Explore the experience with your free tests."}
            </p>
            {hasReachedFreeLimit ? (
              <div className="flex items-center justify-center gap-2">
                <Button disabled>Start New Test</Button>
                <Button onClick={() => setIsUpgradeOpen(true)}>Upgrade</Button>
              </div>
            ) : (
              <Button onClick={() => setIsStartDialogOpen(true)}>
                Start New Test
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Default state with list
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Test Prep</h1>
        {hasReachedFreeLimit ? (
          <div className="flex items-center gap-2">
            <Button disabled>Start New Test</Button>
            <Button onClick={() => setIsUpgradeOpen(true)}>Upgrade</Button>
          </div>
        ) : (
          <Button onClick={() => setIsStartDialogOpen(true)}>
            Start New Test
          </Button>
        )}
      </div>
      {StartTestDialog}
      <UpgradePopup
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
      />

      {PlanBanner}
      {/* Tests grouped by month */}
      <div className="space-y-8">
        {groupedTests.map(({ month, tests }) => (
          <div key={month} className="space-y-4">
            <div className="flex items-center gap-2 text-lg font-semibold text-foreground">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              {month}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tests.map((t: TestWithUserData) => {
                // Check if test has expired (either marked as expired or time has run out)
                // Use local state for immediate UI updates, fallback to calculation
                const hasExpired = expiredTestIds.has(t.id) || isTestExpired(t);
                const effectiveStatus = hasExpired
                  ? "completed" // Show as completed when expired
                  : t.user_status;
                return (
                  <Card key={t.id}>
                    <CardHeader>
                      <CardTitle className="text-base">
                        {t.test_type.toUpperCase()} Test •{" "}
                        {formatDateInLocalTimezone(t.created_at)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <div className="flex items-center gap-2 text-sm">
                        <span>Subjects:</span>
                        <div className="flex gap-1">
                          {t?.subjects?.map((s) => (
                            <Badge key={s} variant="secondary">
                              {s.toUpperCase()}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span>Status:</span>
                        <Badge>
                          {effectiveStatus
                            .replace("_", " ")
                            .charAt(0)
                            .toUpperCase() +
                            effectiveStatus
                              .replace("_", " ")
                              .slice(1)
                              .toLowerCase() || "not_started"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span>Questions:</span>
                        <span>{t?.total_questions}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span>Duration:</span>
                        <span>{Math.floor(t.total_duration / 60)} minutes</span>
                      </div>

                      {effectiveStatus === "in_progress" && !hasExpired && (
                        <CountdownTimer test={t} />
                      )}
                      <div className="flex gap-2 pt-2">
                        {effectiveStatus === "in_progress" && !hasExpired && (
                          <Link href={`/test-prep/${t.id}/test`}>
                            <Button size="sm">Resume</Button>
                          </Link>
                        )}
                        {effectiveStatus === "completed" && (
                          <>
                            <Link href={`/test-prep/${t.id}/results`}>
                              <Button size="sm" variant="secondary">
                                Results
                              </Button>
                            </Link>
                            <Link href={`/test-prep/${t.id}/review-answers`}>
                              <Button size="sm" variant="outline">
                                Review
                              </Button>
                            </Link>
                          </>
                        )}
                        {effectiveStatus === "not_started" && (
                          <Link href={`/test-prep/${t.id}/test`}>
                            <Button size="sm">Start</Button>
                          </Link>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Load More Button */}
      {hasNextPage && (
        <div className="flex justify-center pt-4">
          <Button
            variant="outline"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            className="min-w-32"
          >
            {isFetchingNextPage ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Loading...
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 mr-2" />
                Load More
              </>
            )}
          </Button>
        </div>
      )}

      {/* Show total count if there are tests */}
      {totalCount > allTests.length && (
        <div className="text-center text-sm text-muted-foreground">
          Showing {allTests.length} of {totalCount} tests
        </div>
      )}
    </div>
  );
}
