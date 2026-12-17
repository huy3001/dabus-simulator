import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['pg-boss', 'pg'],
  transpilePackages: ['@dabus-simulator/shared', '@dabus-simulator/db', '@dabus-simulator/worker'],
  outputFileTracingRoot: path.join(__dirname, '../../'),
  async rewrites() {
    return [
      { source: '/oauth2/token', destination: '/api/oauth2/token' },
      {
        source: '/v1/commercetools/:systemCode/:path*',
        destination: '/api/dabus/:systemCode/:path*',
      },
    ];
  },
};

export default nextConfig;
