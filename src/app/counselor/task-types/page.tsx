export default function WIP() {
  return <div>WIP</div>;
}

// import { auth } from "@/old-next-auth";
// import { redirect } from "next/navigation";
// import { TaskTypesClient } from "./task-types-client";
// import { fetchWithAuth } from "@/lib/api";

// // Server-side function to fetch task types
// async function getTaskTypes(backendToken: string, skip: number, limit: number) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-types/?skip=${skip}&limit=${limit}`,
//       {},
//       backendToken
//     );

//     if (!response.ok) {
//       console.error(
//         `Failed to fetch task types: ${response.status} ${response.statusText}`
//       );
//       return { data: [], count: 0, page: 1, pages: 1 };
//     }

//     const result = await response.json();
//     return {
//       data: Array.isArray(result.data) ? result.data : [],
//       count: result.count || 0,
//       page: result.page || 1,
//       pages: result.pages || 1,
//     };
//   } catch (error) {
//     console.error("Error fetching task types:", error);
//     return { data: [], count: 0, page: 1, pages: 1 };
//   }
// }

// // Server-side function to fetch task categories for the combobox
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

// export default async function TaskTypesPage({
//   searchParams,
// }: {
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

//   // Await the searchParams promise and extract pagination parameters
//   const params = await searchParams;
//   const page = params.page ? Number(params.page) : 1;
//   const pageSize = 10;
//   const skip = (page - 1) * pageSize;

//   // Fetch data server-side with proper error handling
//   try {
//     const [taskTypes, taskCategories] = await Promise.all([
//       getTaskTypes(session.backendToken, skip, pageSize),
//       getTaskCategories(session.backendToken),
//     ]);

//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Task Types</h1>
//           <p className="text-muted-foreground mt-2">
//             Manage task types and their category associations.
//           </p>
//         </div>

//         <TaskTypesClient
//           taskTypesData={taskTypes.data}
//           taskCategoriesData={taskCategories}
//           pagination={{
//             currentPage: taskTypes.page,
//             totalPages: taskTypes.pages,
//             totalCount: taskTypes.count,
//             pageSize: pageSize,
//           }}
//           backendToken={session.backendToken}
//         />
//       </div>
//     );
//   } catch (error) {
//     console.error("Error in TaskTypesPage:", error);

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
