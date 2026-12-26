import { defineConfig, loadEnv } from 'vite';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  return {
    server: {
      proxy: {
        '/api/v1': {
          target: env.VITE_API_URL || 'https://clerla-api.onrender.com',
          changeOrigin: true,
        },
      },
    },
  };
});
