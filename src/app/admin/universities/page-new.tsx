import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import UniversitiesGridClient from "@/components/admin/universities/universities-grid-client";
import {
  getStatesWithCounts,
  getUniversityGroups,
  getStaffUsers,
  getInternalTags,
} from "@/lib/actions/admin/universities";

export default async function UniversitiesPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Redirect if not authenticated (though layout should handle this)
  if (!userData) {
    redirect("/sign-in");
  }

  // Fetch initial data server-side
  const [statesData, groupsData, staffUsers, internalTags] = await Promise.all([
    getStatesWithCounts(),
    getUniversityGroups(),
    getStaffUsers(),
    getInternalTags(),
  ]);

  // Transform states data
  const stateOptions = statesData.map((state: any) => ({
    value: state.abb,
    label: state.state,
    checked: false,
    published: state.published ?? 0,
    ready: state.ready ?? 0,
  }));

  // Transform groups data
  const groupOptions = groupsData.map((group: string) => ({
    value: group,
    label: group,
    checked: false,
  }));

  // Transform staff users for assignee options
  const assigneeOptions = staffUsers.map((user) => ({
    value: user.id,
    label: `${user.firstName || "Unnamed"} ${user.lastName || "User"}`,
    checked: user.id === userData.id,
  }));

  // Transform internal tags data
  const internalTagOptions = internalTags.map((tag: string) => ({
    value: tag,
    label: tag,
    checked: false,
  }));

  return (
    <div className="container mx-auto">
      <UniversitiesGridClient
        initialStateOptions={stateOptions}
        initialGroupOptions={groupOptions}
        initialAssigneeOptions={assigneeOptions as any}
        initialInternalTagOptions={internalTagOptions}
        currentUserId={userData.id}
      />
    </div>
  );
}
