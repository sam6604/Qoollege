"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "next-auth/react";
import { createTest } from "./api";
import type { Subject } from "@/types/test-prep";

export default function TestConfigForm() {
  const router = useRouter();
  const { data: session } = useSession();
  const [subjects, setSubjects] = useState<Subject[]>(["ebrw", "math"]);

  const isPremium = Boolean(session?.user?.isActive);
  const questionLimit = isPremium ? 10 : 5;

  const toggleSubject = (sub: Subject) => {
    setSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const handleStart = async () => {
    if (subjects.length === 0) return;
    const test = await createTest({ subjects });
    router.push(`/test-prep/${test.id}/instructions`);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">Configure your test</h2>
            <p className="text-sm text-muted-foreground">
              Choose subjects and review time and question limits.
            </p>
          </div>
          <div className="space-y-4">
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
            <div className="text-sm text-muted-foreground">
              Questions per subject: {questionLimit}
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleStart} disabled={subjects.length === 0}>
              Start Test
            </Button>
            <Button variant="outline" onClick={() => router.push("/test-prep")}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
