export default function WIP() {
  return <div>WIP</div>;
}

// import { auth } from "@/old-next-auth";
// import { QuestionRenderer } from "@/components/admin/sat-analytics/question-renderer";

// async function getQuestionData(id: string, token: string) {
//   if (!id || !token) {
//     return;
//   }

//   try {
//     const response = await fetch(
//       `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/questions/${id}`,
//       {
//         method: "GET",
//         headers: {
//           Authorization: `Bearer ${token}`,
//           "Content-Type": "application/json",
//         },
//       }
//     );

//     if (!response.ok) {
//       const errorText = await response.text();
//       console.error("API Error Response:", response.status, errorText);
//       throw new Error("Failed to fetch question data");
//     }

//     const data = await response.json();

//     return data;
//   } catch (error) {
//     console.error("Error fetching question data:", error);
//     return null;
//   }
// }

// export default async function QuestionDetail({
//   params,
// }: {
//   params: Promise<{ id: string }>;
// }) {
//   const { id } = await params;
//   const session = await auth();

//   if (!session?.backendToken) {
//     console.error("No backend token found in session");
//     return null;
//   }

//   const questionData = await getQuestionData(id, session.backendToken);

//   if (!questionData) {
//     return (
//       <div className="p-8 text-center">
//         <h1 className="text-2xl font-bold text-red-600">Error</h1>
//         <p className="text-muted-foreground mt-2">
//           Failed to fetch question data
//         </p>
//       </div>
//     );
//   }

//   return (
//     <div className="container mx-auto p-6">
//       <QuestionRenderer question={questionData} />
//     </div>
//   );
// }
