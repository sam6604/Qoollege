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
    // process.env.NODE_ENV !== "development" &&
    !session.user.roles.some((role) => ["STAFF", "SUPERUSER"].includes(role))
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
