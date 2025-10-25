import { AutoRedirect } from "@/components/linked-accounts/auto-redirect";

export default function HomePage() {
  // Use client-side redirect to avoid hooks conflict with layout components
  return <AutoRedirect to="/universities" />;
}
