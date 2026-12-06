import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  async redirects() {
    return [
      { source: '/', destination: '/landing', permanent: false },
      { source: '/empresas', destination: '/admin/empresas', permanent: false },
      { source: '/empresas/:path*', destination: '/admin/empresas/:path*', permanent: false },
      { source: '/planes', destination: '/admin/planes', permanent: false },
      { source: '/planes/:path*', destination: '/admin/planes/:path*', permanent: false },
    ];
  },
  serverExternalPackages: ['bcryptjs'],
  experimental: {
    serverActions: {
      bodySizeLimit: '3mb',
    },
  },
};

export default nextConfig;
