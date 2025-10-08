export default function WIP() {
  return <div>WIP</div>;
}

// import { auth } from "@/old-next-auth";
// import { redirect } from "next/navigation";
// import { TaskTypesClient } from "../task-types-client";
// import { fetchWithAuth } from "@/lib/api";

// // Server-side function to fetch all task types
// async function getTaskTypes(backendToken: string) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/?skip=0&limit=999`,
//       {},
//       backendToken
//     );

//     if (!response.ok) {
//       console.error(
//         `Failed to fetch task types: ${response.status} ${response.statusText}`
//       );
//       return [];
//     }

//     const data = await response.json();
//     return Array.isArray(data) ? data : [];
//   } catch (error) {
//     console.error("Error fetching task types:", error);
//     return [];
//   }
// }

// // Server-side function to fetch task categories
// async function getTaskCategories(backendToken: string) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/?skip=0&limit=999`,
//       {},
//       backendToken
//     );

//     if (!response.ok) {
//       console.error(
//         `Failed to fetch task categories: ${response.status} ${response.statusText}`
//       );
//       return [];
//     }

//     const data = await response.json();
//     return Array.isArray(data.data) ? data.data : [];
//   } catch (error) {
//     console.error("Error fetching task categories:", error);
//     return [];
//   }
// }

// // Server-side function to fetch specific task type
// async function getTaskType(backendToken: string, taskTypeId: string) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/${taskTypeId}`,
//       {},
//       backendToken
//     );

//     if (!response.ok) {
//       console.error(
//         `Failed to fetch task type: ${response.status} ${response.statusText}`
//       );
//       return null;
//     }

//     const data = await response.json();
//     return data;
//   } catch (error) {
//     console.error("Error fetching task type:", error);
//     return null;
//   }
// }

// export default async function TaskTypeEditPage({
//   params,
//   searchParams,
// }: {
//   params: Promise<{ taskTypeId: string }>;
//   searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
// }) {
//   const session = await auth();

//   // Check if user is authenticated and has COUNSELOR role
//   if (!session?.user?.email) {
//     redirect("/sign-in");
//   }

//   if (!session.user.roles.includes("COUNSELOR")) {
//     redirect("/admin/dashboard");
//   }

//   // Await the params and searchParams promises
//   const { taskTypeId } = await params;
//   const searchParamsResolved = await searchParams;
//   const page = searchParamsResolved.page
//     ? Number(searchParamsResolved.page)
//     : 1;
//   const pageSize = 10;

//   // Fetch data server-side with proper error handling
//   try {
//     const [taskTypes, taskCategories, selectedTaskType] = await Promise.all([
//       getTaskTypes(session.backendToken),
//       getTaskCategories(session.backendToken),
//       getTaskType(session.backendToken, taskTypeId),
//     ]);

//     // If the specific task type is not found, redirect to main page
//     if (!selectedTaskType) {
//       redirect("/counselor/task-types");
//     }

//     // Calculate pagination since we're getting all data at once
//     const totalCount = taskTypes.length;
//     const totalPages = Math.ceil(totalCount / pageSize);
//     const skip = (page - 1) * pageSize;
//     const paginatedTaskTypes = taskTypes.slice(skip, skip + pageSize);

//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Task Types</h1>
//           <p className="text-muted-foreground mt-2">
//             Manage task types and their category associations.
//           </p>
//         </div>

//         <TaskTypesClient
//           taskTypesData={paginatedTaskTypes}
//           taskCategoriesData={taskCategories}
//           pagination={{
//             currentPage: page,
//             totalPages: totalPages,
//             totalCount: totalCount,
//             pageSize: pageSize,
//           }}
//           backendToken={session.backendToken}
//           initialSelectedTaskType={selectedTaskType}
//         />
//       </div>
//     );
//   } catch (error) {
//     console.error("Error in TaskTypeEditPage:", error);

//     // Return error state UI
//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Task Types</h1>
//           <p className="text-muted-foreground mt-2">
//             Manage task types and their category associations.
//           </p>
//         </div>

//         <div className="flex items-center justify-center min-h-[400px]">
//           <div className="text-center">
//             <h2 className="text-xl font-semibold text-destructive mb-2">
//               Unable to load data
//             </h2>
//             <p className="text-muted-foreground mb-4">
//               There was an error loading the task types data. Please try
//               refreshing the page.
//             </p>
//             <button
//               onClick={() => window.location.reload()}
//               className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-main/90"
//             >
//               Refresh Page
//             </button>
//           </div>
//         </div>
//       </div>
//     );
//   }
// }
