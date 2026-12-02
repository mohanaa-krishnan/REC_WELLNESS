/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@rec/shared-types', '@rec/validation'],
};

export default nextConfig;
