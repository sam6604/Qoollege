import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import UniversitiesGridClient from "@/components/admin/universities/universities-grid-client";
import {
  getStatesWithCounts,
  getUniversityGroups,
  getStaffUsers,
} from "@/lib/actions/admin/universities";

export default async function UniversitiesPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Redirect if not authenticated (though layout should handle this)
  if (!userData) {
    redirect("/sign-in");
  }

  // Fetch initial data server-side
  const [statesData, groupsData, staffUsers] = await Promise.all([
    getStatesWithCounts(),
    getUniversityGroups(),
    getStaffUsers(),
  ]);

  // Transform states data
  const stateOptions = ((statesData as any[]) || []).map((state: any) => ({
    value: state.abb,
    label: state.state,
    checked: false,
    published: state.published ?? 0,
    ready: state.ready ?? 0,
  }));

  // Transform groups data
  const groupOptions = ((groupsData as string[]) || []).map(
    (group: string) => ({
      value: group,
      label: group,
      checked: false,
    })
  );

  // Transform staff users for assignee options
  const assigneeOptions = ((staffUsers as any[]) || []).map((user: any) => ({
    value: user.id,
    label: `${user.firstName || "Unnamed"} ${user.lastName || "User"}`,
    checked: user.id === userData.id,
  }));

  return (
    <div className="container mx-auto">
      <UniversitiesGridClient
        initialStateOptions={stateOptions}
        initialGroupOptions={groupOptions}
        initialAssigneeOptions={assigneeOptions}
        currentUserId={userData.id}
      />
    </div>
  );
}
