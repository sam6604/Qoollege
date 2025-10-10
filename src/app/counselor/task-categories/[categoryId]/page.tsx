export default function WIP() {
  return <div>WIP</div>;
}

// import { auth } from "@/old-next-auth";
// import { redirect } from "next/navigation";
// import { TaskCategoriesClient } from "../task-categories-client";
// import { fetchWithAuth } from "@/lib/api";

// // Server-side function to fetch all task categories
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
//     return Array.isArray(data) ? data : [];
//   } catch (error) {
//     console.error("Error fetching task categories:", error);
//     return [];
//   }
// }

// // Server-side function to fetch specific category
// async function getTaskCategory(backendToken: string, categoryId: string) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/task-categories/${categoryId}`,
//       {},
//       backendToken
//     );

//     if (!response.ok) {
//       console.error(
//         `Failed to fetch task category: ${response.status} ${response.statusText}`
//       );
//       return null;
//     }

//     const data = await response.json();
//     return data;
//   } catch (error) {
//     console.error("Error fetching task category:", error);
//     return null;
//   }
// }

// export default async function TaskCategoryEditPage({
//   params,
//   searchParams,
// }: {
//   params: Promise<{ categoryId: string }>;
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
//   const { categoryId } = await params;
//   const searchParamsResolved = await searchParams;
//   const page = searchParamsResolved.page
//     ? Number(searchParamsResolved.page)
//     : 1;
//   const pageSize = 10;

//   // Fetch data server-side with proper error handling
//   try {
//     const [taskCategories, selectedCategory] = await Promise.all([
//       getTaskCategories(session.backendToken),
//       getTaskCategory(session.backendToken, categoryId),
//     ]);

//     // If the specific category is not found, redirect to main page
//     if (!selectedCategory) {
//       redirect("/counselor/task-categories");
//     }

//     // Calculate pagination since we're getting all data at once
//     const totalCount = taskCategories.length;
//     const totalPages = Math.ceil(totalCount / pageSize);
//     const skip = (page - 1) * pageSize;
//     const paginatedCategories = taskCategories.slice(skip, skip + pageSize);

//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Task Categories</h1>
//           <p className="text-muted-foreground mt-2">
//             Manage task categories and their configurations.
//           </p>
//         </div>

//         <TaskCategoriesClient
//           categoriesData={paginatedCategories}
//           pagination={{
//             currentPage: page,
//             totalPages: totalPages,
//             totalCount: totalCount,
//             pageSize: pageSize,
//           }}
//           backendToken={session.backendToken}
//           initialSelectedCategory={selectedCategory}
//         />
//       </div>
//     );
//   } catch (error) {
//     console.error("Error in TaskCategoryEditPage:", error);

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
