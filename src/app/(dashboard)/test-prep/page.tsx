import { auth } from "@/auth";
import { redirect } from "next/navigation";
import TestListContainer from "@/components/test-prep/TestListContainer";

export default async function SATDashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Test Prep</h1>
      </div>
      <TestListContainer />
    </div>
  );
}
