import EssayGenie from "@/components/essay-genie/essay-genie";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Essay Genie | Qoollege",
  description: "Get personalized essay drafts with our AI-powered Essay Genie",
};

export default function EssayGeniePage() {
  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      <EssayGenie />
    </div>
  );
}
