import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {

  const session = await auth()
  
  if (!session?.user?.email) {
    redirect('/sign-in')
  }


  return (
    <SidebarProvider>
      <Header user={session.user} />  
      <AppSidebar />
      <SidebarInset>
        <main className="mt-10">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
