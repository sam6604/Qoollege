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

  // By default, users will see only universities assigned to themselves
  // This is achieved by setting the current user's assignee option as checked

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
  // Ensure current user is always in the list and checked by default
  const staffUsersList = (staffUsers as any[]) || [];
  const currentUserInList = staffUsersList.find(
    (user: any) => user.id === userData.id
  );

  const assigneeOptions = staffUsersList.map((user: any) => ({
    value: user.id,
    label: `${user.firstName || "Unnamed"} ${user.lastName || "User"}`,
    checked: user.id === userData.id, // Check current user by default
  }));

  // If current user is not in staff list, add them
  if (!currentUserInList) {
    assigneeOptions.unshift({
      value: userData.id,
      label: `${userData.firstName || "Unnamed"} ${userData.lastName || "User"} (You)`,
      checked: true,
    });
  }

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
