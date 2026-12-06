import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'https://fwbtnpdfjbjizkhtecbv.supabase.co/functions/v1/robogenesis-api',
        changeOrigin: true,
        secure: true
      },
      '/uploads': {
        target: 'https://fwbtnpdfjbjizkhtecbv.supabase.co/functions/v1/robogenesis-api',
        changeOrigin: true,
        secure: true
      }
    }
  }
});
