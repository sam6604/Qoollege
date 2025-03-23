import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  if (!session?.user?.isActive) {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=finalize`,
      {
        method: "POST",
      },
      session.backendToken
    );

    const res = await response.json();
    console.log(res);
    if (!res.ok) {
      return <>Something went wrong. Please contact support.</>;
    }
    redirect("/onboarding?step=finalize");
  }

  return (
    <SidebarProvider>
      {/* <Header user={{
        access_token: "test",
        firstName: "John", 
        lastName: "Doe",
        email: "john.doe@example.com",
        sub: "1234567890",
        id: "1234567890",
        name: "John Doe",
      token_type: "Bearer",
      }} />   */}
      <Header user={session.user} />
      <AppSidebar />
      <SidebarInset>
        <main className="mt-10 p-2 md:px-4 md:py-2">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
