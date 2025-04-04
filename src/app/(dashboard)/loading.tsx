import Loader from "@/components/ui/loader";
export default function Loading() {
  return (
    <div className="flex justify-center items-center min-h-screen">
      <Loader className="w-16 h-16" />
    </div>
  );
}
