import { auth } from "@/auth";
import { redirect } from "next/navigation";
import TestListContainer from "@/components/test-prep/TestListContainer";

export default async function SATDashboardPage() {
  return (
    <div className="space-y-6">
      <TestListContainer />
    </div>
  );
}
