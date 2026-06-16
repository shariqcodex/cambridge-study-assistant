/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // pdf-parse must run in the Node runtime and not be bundled by webpack.
    serverComponentsExternalPackages: ["pdf-parse"],
  },
};

export default nextConfig;
