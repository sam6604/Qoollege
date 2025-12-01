import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import UniversitiesGridClient from "@/components/admin/universities/universities-grid-client";
import {
  getStatesWithCounts,
  getUniversityGroups,
  getStaffWithUniversityCounts,
  getInternalTags,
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

  // Fetch initial data server-side.
  const [statesData, groupsData, staffUsersWithCounts, internalTagsData] =
    await Promise.all([
      getStatesWithCounts(),
      getUniversityGroups(),
      getStaffWithUniversityCounts(),
      getInternalTags(),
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

  // Transform internal tags data
  const internalTagOptions = ((internalTagsData as string[]) || []).map(
    (tag: string) => ({
      value: tag,
      label: tag,
      checked: false,
    })
  );

  // Transform staff users for assignee options
  // Format: UserName (count) - same as Questions module
  // Only includes users who have been assigned at least one university
  const staffUsersList = staffUsersWithCounts || [];
  const currentUserInList = staffUsersList.find(
    (user) => user.id === userData.id
  );

  const assigneeOptions = staffUsersList.map((user) => {
    const userName =
      `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Unnamed User";
    return {
      value: user.id,
      label: userName,
      email: user.email,
      universityCount: user.universityCount,
      checked: user.id === userData.id, // Check current user by default
    };
  });

  return (
    <div className="container mx-auto">
      <UniversitiesGridClient
        initialStateOptions={stateOptions}
        initialGroupOptions={groupOptions}
        initialAssigneeOptions={assigneeOptions}
        initialInternalTagOptions={internalTagOptions}
        currentUserId={userData.id}
      />
    </div>
  );
}
