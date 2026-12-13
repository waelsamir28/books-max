import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required for desktop packaging (the .NET host runs the standalone server).
  output: "standalone",
};

export default nextConfig;
