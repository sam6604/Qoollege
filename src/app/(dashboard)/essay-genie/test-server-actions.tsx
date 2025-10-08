"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  generatePiqAction,
  addPiqAction,
  generateUcqAction,
  getStandalonePiqsAction,
  getOverviewDashboardAction
} from "@/lib/actions/essay-genie";
import toast from "react-hot-toast";

export default function TestServerActions() {
  const [isPending, startTransition] = useTransition();
  const [results, setResults] = useState<any>(null);

  // Test data
  const [universityId, setUniversityId] = useState("");
  const [programId, setProgramId] = useState("");
  const [wordLimit, setWordLimit] = useState(650);
  const [piqQuestion, setPiqQuestion] = useState("");

  const handleGeneratePIQ = () => {
    if (!universityId || !programId) {
      toast.error("Please provide both university and program IDs");
      return;
    }

    startTransition(async () => {
      try {
        const result = await generatePiqAction({
          university_id: universityId,
          program_id: programId,
          word_limit: wordLimit,
        });

        if (result.success) {
          toast.success("PIQ generated successfully!");
          setResults(result.data);
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        toast.error("Failed to generate PIQ");
        console.error(error);
      }
    });
  };

  const handleAddPIQ = () => {
    if (!universityId || !programId || !piqQuestion) {
      toast.error("Please provide university ID, program ID, and question");
      return;
    }

    startTransition(async () => {
      try {
        const result = await addPiqAction({
          university_id: universityId,
          program_id: programId,
          question: piqQuestion,
          word_limit: wordLimit,
          is_active: true,
        });

        if (result.success) {
          toast.success("PIQ added successfully!");
          setResults(result.data);
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        toast.error("Failed to add PIQ");
        console.error(error);
      }
    });
  };

  const handleGetStandalonePIQs = () => {
    startTransition(async () => {
      try {
        const result = await getStandalonePiqsAction();

        if (result.success) {
          toast.success("Standalone PIQs fetched successfully!");
          setResults(result.data);
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        toast.error("Failed to fetch standalone PIQs");
        console.error(error);
      }
    });
  };

  const handleGetOverview = () => {
    startTransition(async () => {
      try {
        const result = await getOverviewDashboardAction();

        if (result.success) {
          toast.success("Overview dashboard fetched successfully!");
          setResults(result.data);
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        toast.error("Failed to fetch overview");
        console.error(error);
      }
    });
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Test Essay Genie Server Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Input Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="university-id">University ID</Label>
              <Input
                id="university-id"
                value={universityId}
                onChange={(e) => setUniversityId(e.target.value)}
                placeholder="Enter university UUID"
              />
            </div>
            <div>
              <Label htmlFor="program-id">Program ID</Label>
              <Input
                id="program-id"
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                placeholder="Enter program UUID"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="word-limit">Word Limit</Label>
            <Input
              id="word-limit"
              type="number"
              value={wordLimit}
              onChange={(e) => setWordLimit(Number(e.target.value))}
              placeholder="650"
            />
          </div>

          <div>
            <Label htmlFor="piq-question">PIQ Question (for adding custom PIQ)</Label>
            <Textarea
              id="piq-question"
              value={piqQuestion}
              onChange={(e) => setPiqQuestion(e.target.value)}
              placeholder="Enter your custom PIQ question"
              rows={3}
            />
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Button
              onClick={handleGeneratePIQ}
              disabled={isPending}
              variant="default"
            >
              Generate PIQ
            </Button>

            <Button
              onClick={handleAddPIQ}
              disabled={isPending}
              variant="secondary"
            >
              Add PIQ
            </Button>

            <Button
              onClick={handleGetStandalonePIQs}
              disabled={isPending}
              variant="outline"
            >
              Get Standalone PIQs
            </Button>

            <Button
              onClick={handleGetOverview}
              disabled={isPending}
              variant="ghost"
            >
              Get Overview
            </Button>
          </div>

          {/* Loading State */}
          {isPending && (
            <div className="flex items-center justify-center p-4">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mr-2"></div>
              <span>Processing...</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results Display */}
      {results && (
        <Card>
          <CardHeader>
            <CardTitle>Results</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="bg-muted p-4 rounded-lg overflow-auto text-sm">
              {JSON.stringify(results, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}