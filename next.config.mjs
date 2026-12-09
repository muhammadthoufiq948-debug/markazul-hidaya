/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: '/index.html',
        destination: '/',
        permanent: false,
      },
      {
        source: '/home.html',
        destination: '/',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
