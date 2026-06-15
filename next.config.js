/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',   // required for optimised Docker image
};

module.exports = nextConfig;
