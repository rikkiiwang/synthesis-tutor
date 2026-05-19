import { fileURLToPath } from "node:url";
import { dirname } from "node:path";

const projectRoot = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pin the file-tracing root to this project so Next.js does not walk up
  // into the parent directory looking for a workspace root.
  outputFileTracingRoot: projectRoot,
};

export default nextConfig;
