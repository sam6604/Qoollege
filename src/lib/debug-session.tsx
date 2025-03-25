"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function DebugSession() {
  const { data: session, update } = useSession();
  const [updateStatus, setUpdateStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdateTime, setLastUpdateTime] = useState<string | null>(null);

  useEffect(() => {
    console.log("Current session:", session);
  }, [session]);

  const handleTestUpdate = async () => {
    try {
      setUpdateStatus("loading");
      setErrorMessage(null);
      console.log("Attempting to update session...");

      // Generate a unique test value
      const testValue = "test_customer_" + Date.now();
      console.log(`Setting scidUpdate to: ${testValue}`);

      // Use the specific update fields that the jwt callback will recognize
      await update({
        scidUpdate: testValue,
        isActiveUpdate: true,
      });

      setUpdateStatus("success");
      setLastUpdateTime(new Date().toISOString());
      console.log("Session update completed");
    } catch (error) {
      console.error("Session update failed:", error);
      setUpdateStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Unknown error");
    }
  };

  return (
    <div className="p-4 border rounded-md bg-gray-50 my-4">
      <h3 className="font-medium mb-2">Session Debug</h3>

      <div className="mb-4">
        <p className="text-sm mb-1">
          Status: <span className="font-medium">{updateStatus}</span>
        </p>
        {lastUpdateTime && (
          <p className="text-sm mb-1">Last update attempt: {lastUpdateTime}</p>
        )}
        {errorMessage && (
          <Alert variant="destructive" className="mt-2">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
      </div>

      <pre className="bg-black text-white p-2 rounded text-xs overflow-auto max-h-40 mb-4">
        {JSON.stringify(session, null, 2)}
      </pre>

      <div className="flex gap-2">
        <Button
          onClick={handleTestUpdate}
          disabled={updateStatus === "loading"}
          className="bg-blue-600 hover:bg-blue-700"
        >
          {updateStatus === "loading" ? "Updating..." : "Test Session Update"}
        </Button>

        <Button onClick={() => window.location.reload()} variant="outline">
          Reload Page
        </Button>
      </div>
    </div>
  );
}
