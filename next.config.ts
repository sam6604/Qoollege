import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    // remotePatterns: [
    //   {
    //     protocol: "https",
    //     hostname: "upload.wikimedia.org",
    //     port: "",
    //     pathname: "/**",
    //     search: "",
    //   },
    //   {
    //     protocol: "https",
    //     hostname: "1000logos.net",
    //     port: "",
    //     pathname: "/**",
    //     search: "",
    //   },
    //   {
    //     protocol: "https",
    //     hostname: "shrunkenhead.com",
    //     port: "",
    //     pathname: "/**",
    //     search: "",
    //   },
    // ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
