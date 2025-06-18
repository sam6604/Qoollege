export const ensureUrlProtocol = (url?: string): string | null => {
    if (!url || typeof url !== "string") return null
  
    // Reject URLs that don't start with http(s):// or www.
    if (!/^(https?:\/\/|www\.)/i.test(url.trim())) return null;
  
    // Add protocol if it's missing
    if (!/^https?:\/\//i.test(url)) {
      return `https://${url}`;
    }
  
    return url;
  };