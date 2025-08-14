"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getTestSession } from "./api";
import { useState } from "react";

export default function BeginTestButton({ testId }: { testId: string }) {
  const router = useRouter();
  const [ack, setAck] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleBegin = async () => {
    setLoading(true);
    await getTestSession(testId);
    router.push(`/test-prep/${testId}/test`);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <input
          id="ack"
          type="checkbox"
          checked={ack}
          onChange={(e) => setAck(e.target.checked)}
        />
        <label htmlFor="ack">I understand the test will be timed</label>
      </div>
      <Button onClick={handleBegin} disabled={!ack || loading}>
        {loading ? "Starting…" : "Begin Test"}
      </Button>
    </div>
  );
}
