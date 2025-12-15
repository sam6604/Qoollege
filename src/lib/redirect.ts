import {RedirectParam} from "@/types/redirect";
export const getSafeRedirectUrl = (
    redirect: RedirectParam,
    fallback = "/"
  ): string => {
    if (!redirect) return fallback;
  
    // allow only relative paths (no //, no http)
    if (redirect.startsWith("/") && !redirect.startsWith("//")) {
      return redirect;
    }
  
    console.warn("Blocked unsafe redirect:", redirect);
    return fallback;
  };
  