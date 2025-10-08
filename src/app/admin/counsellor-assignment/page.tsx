export default function WIP() {
  return <div>WIP</div>;
}

// import { auth } from "@/old-next-auth";
// import { redirect } from "next/navigation";
// import { CounsellorAssignmentClient } from "./counsellor-assignment-client";
// import { fetchWithAuth } from "@/lib/api";

// // Server-side functions to fetch data
// async function getUsers(backendToken: string) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/users/grid?role=all&skip=0&limit=999`,
//       {},
//       backendToken
//     );

//     if (!response.ok) {
//       console.error(
//         `Failed to fetch users: ${response.status} ${response.statusText}`
//       );
//       return [];
//     }

//     const data = await response.json();
//     // The backend returns { data: User[], count: number }, so we need to extract the data
//     return data.data || [];
//   } catch (error) {
//     console.error("Error fetching users:", error);
//     return [];
//   }
// }

// async function getCounsellorAssignments(
//   backendToken: string,
//   skip: number = 0,
//   limit: number = 10
// ) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/counselor-students/?skip=${skip}&limit=${limit}`,
//       {},
//       backendToken
//     );

//     const result = await response.json();
//     if (!response.ok) {
//       console.error(
//         `Failed to fetch counsellor assignments: ${response.status} ${response.statusText}`
//       );
//       return { data: [], count: 0, page: 1, pages: 1 };
//     }

//     return {
//       data: Array.isArray(result.data) ? result.data : [],
//       count: result.count || 0,
//       page: result.page || 1,
//       pages: result.pages || 1,
//     };
//   } catch (error) {
//     console.error("Error fetching counsellor assignments:", error);
//     return { data: [], count: 0, page: 1, pages: 1 };
//   }
// }

// // Helper function to get all assigned student IDs for filtering unassigned students
// async function getAllAssignedStudentIds(backendToken: string) {
//   try {
//     const response = await fetchWithAuth(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/counselor-students/?skip=0&limit=9999`,
//       {},
//       backendToken
//     );

//     const result = await response.json();
//     if (!response.ok) {
//       return [];
//     }

//     const assignments = result.data || [];
//     return assignments.map((assignment: any) => assignment.student_id);
//   } catch (error) {
//     console.error("Error fetching all assignments for filtering:", error);
//     return [];
//   }
// }

// export default async function CounsellorAssignmentPage({
//   searchParams,
// }: {
//   searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
// }) {
//   const session = await auth();

//   // Check if user is authenticated and has SUPERUSER role
//   if (!session?.user?.email) {
//     redirect("/sign-in");
//   }

//   if (!session.user.roles.includes("SUPERUSER")) {
//     redirect("/admin/dashboard");
//   }

//   // Await the searchParams promise and extract pagination parameters
//   const params = await searchParams;
//   const page = params.page ? Number(params.page) : 1;
//   // const pageSize = params.pageSize ? Number(params.pageSize) : 1;
//   const pageSize = 10;
//   const skip = (page - 1) * pageSize;

//   // Fetch data server-side with proper error handling
//   try {
//     const [users, assignmentsResult, allAssignedStudentIds] = await Promise.all(
//       [
//         getUsers(session.backendToken),
//         getCounsellorAssignments(session.backendToken, skip, pageSize),
//         getAllAssignedStudentIds(session.backendToken),
//       ]
//     );

//     // console.log(assignmentsResult);
//     // Filter users by roles with null safety
//     const counsellors = users.filter((user: any) =>
//       user.roles?.some((role: any) => role === "COUNSELOR")
//     );

//     const students = users.filter((user: any) =>
//       user.roles?.some((role: any) => role === "STUDENT")
//     );

//     // Filter unassigned students using all assignment data
//     const unassignedStudents = students.filter(
//       (student: any) => !allAssignedStudentIds.includes(student.id)
//     );

//     const totalPages = Math.ceil(assignmentsResult.count / pageSize);
//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Counsellor Assignment</h1>
//           <p className="text-muted-foreground mt-2">
//             Assign counsellors to students and manage existing assignments.
//           </p>
//         </div>

//         <CounsellorAssignmentClient
//           counsellors={counsellors}
//           students={students}
//           unassignedStudents={unassignedStudents}
//           assignmentsData={assignmentsResult.data}
//           pagination={{
//             currentPage: assignmentsResult.page,
//             totalPages: assignmentsResult.pages,
//             totalCount: assignmentsResult.count,
//             pageSize: pageSize,
//           }}
//         />
//       </div>
//     );
//   } catch (error) {
//     console.error("Error in CounsellorAssignmentPage:", error);

//     // Return error state UI
//     return (
//       <div className="container mx-auto py-6">
//         <div className="mb-6">
//           <h1 className="text-3xl font-bold">Counsellor Assignment</h1>
//           <p className="text-muted-foreground mt-2">
//             Assign counsellors to students and manage existing assignments.
//           </p>
//         </div>

//         <div className="flex items-center justify-center min-h-[400px]">
//           <div className="text-center">
//             <h2 className="text-xl font-semibold text-destructive mb-2">
//               Unable to load data
//             </h2>
//             <p className="text-muted-foreground mb-4">
//               There was an error loading the counsellor assignment data. Please
//               try refreshing the page.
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
