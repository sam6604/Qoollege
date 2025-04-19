import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { University } from "@/types/admin-universtiy";
import { universityService } from "@/lib/api/university-service";

export function useUniversity(universityId: string) {
  const queryClient = useQueryClient();

  // Query for fetching university data
  const universityQuery = useQuery({
    queryKey: ["university", universityId],
    queryFn: () => universityService.getUniversity(universityId),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  // Mutation for updating university data
  const updateUniversityMutation = useMutation({
    mutationFn: (data: University) =>
      universityService.updateUniversity(universityId, data),
    onSuccess: (data) => {
      // Update the cache with the new data
      queryClient.setQueryData(["university", universityId], data);
      // Optionally invalidate the universities list query
      queryClient.invalidateQueries({ queryKey: ["universities"] });
    },
  });

  return {
    university: universityQuery.data,
    isLoading: universityQuery.isLoading,
    isError: universityQuery.isError,
    error: universityQuery.error,
    updateUniversity: updateUniversityMutation.mutate,
    isUpdating: updateUniversityMutation.isPending,
    updateError: updateUniversityMutation.error,
  };
}
