export default function WIP() {
  return <div>WIP</div>;
}

// import { auth } from "@/old-next-auth";
// import { redirect } from "next/navigation";
// import { TaskCategoriesClient } from "@/app/counselor/task-categories/task-categories-client";
// import { fetchWithAuth } from "@/lib/api";

// // Server-side function to fetch task categories
// async function getTaskCategories(
//   backendToken: string,
//   skip: number,
//   limit: number
// ) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/?skip=${skip}&limit=${limit}`,
//       {},
//       backendToken
//     );

//     if (!response.ok) {
//       console.error(
//         `Failed to fetch task categories: ${response.status} ${response.statusText}`
//       );
//       return { data: [], count: 0, page: 1, pages: 1 };
//     }

//     const data = await response.json();
//     return {
//       data: data.data || [],
//       count: data.count || 0,
//       page: data.page || 1,
//       pages: data.pages || 1,
//     };
//   } catch (error) {
//     console.error("Error fetching task categories:", error);
//     return { data: [], count: 0, page: 1, pages: 1 };
//   }
// }

// export default async function TaskCategoriesPage({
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
//     const taskCategories = await getTaskCategories(
//       session.backendToken,
//       skip,
//       pageSize
//     );

//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Task Categories</h1>
//           <p className="text-muted-foreground mt-2">
//             Manage task categories and their configurations.
//           </p>
//         </div>

//         <TaskCategoriesClient
//           categoriesData={taskCategories.data}
//           pagination={{
//             currentPage: taskCategories.page,
//             totalPages: taskCategories.pages,
//             totalCount: taskCategories.count,
//             pageSize: pageSize,
//           }}
//           backendToken={session.backendToken}
//         />
//       </div>
//     );
//   } catch (error) {
//     console.error("Error in TaskCategoriesPage:", error);

//     // Return error state UI
//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Task Categories</h1>
//           <p className="text-muted-foreground mt-2">
//             Manage task categories and their configurations.
//           </p>
//         </div>

//         <div className="flex items-center justify-center min-h-[400px]">
//           <div className="text-center">
//             <h2 className="text-xl font-semibold text-destructive mb-2">
//               Unable to load data
//             </h2>
//             <p className="text-muted-foreground mb-4">
//               There was an error loading the task categories data. Please try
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
