import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

import { AdminSidebar } from "@/components/layout/admin-sidebar";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  if (
    session.user.roles.includes("COUNSELOR") 
    && !session.user.roles.includes("SUPERUSER") 
  ) {
    redirect("/counselor/tasks");
  }
  
  if (
    !session.user.roles.includes("STAFF") &&
    process.env.NODE_ENV !== "development"
  ) {
    redirect("/");
  }

  const isSuperuser = session.user.roles.includes("SUPERUSER");

  return (
    <SidebarProvider>
      <Header user={session.user} />
      <AdminSidebar isSuperuser={isSuperuser} />
      <SidebarInset>
        <main className="mt-10 p-2 md:px-4 md:py-2">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
