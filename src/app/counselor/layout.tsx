export default function WIP() {
  return <div>WIP</div>;
}

// import { AppSidebar } from "@/components/layout/sidebar";
// import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
// import { auth } from "@/old-next-auth";
// import { redirect } from "next/navigation";

// import { AdminSidebar } from "@/components/layout/admin-sidebar";
// import { CounsellorSidebar } from "@/components/layout/counsellor-sidebar";

// export default async function RootLayout({
//   children,
// }: {
//   children: React.ReactNode;
// }) {
//   const session = await auth();

//   if (!session?.user?.email) {
//     redirect("/sign-in");
//   }

//   if (
//     // process.env.NODE_ENV !== "development" &&
//     !session.user.roles.some((role) => ["COUNSELOR"].includes(role))
//   ) {
//     redirect("/");
//   }

//   const isCounsellor = session.user.roles.includes("COUNSELOR");

//   return (
//     <SidebarProvider>
//       <Header user={session.user} />
//       <CounsellorSidebar />
//       <SidebarInset>
//         <main className="mt-20 p-2 md:px-4 md:py-2">{children}</main>
//       </SidebarInset>
//     </SidebarProvider>
//   );
// }
