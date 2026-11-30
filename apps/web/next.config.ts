import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@prime-soapbox/shared-types",
    "@prime-soapbox/database",
    "@prime-soapbox/translation-engine",
  ],
};

export default nextConfig;
