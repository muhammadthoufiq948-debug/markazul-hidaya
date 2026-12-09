/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: '/index.html',
        destination: '/login',
        permanent: false,
      },
      {
        source: '/home.html',
        destination: '/login',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
