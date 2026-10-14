import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    rolldownOptions: {
      output: {
        // تقسيم المكتبات الثقيلة لأجزاء منفصلة تُحمَّل عند الحاجة فقط
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return;
          if (id.includes('react-router') || id.includes('react-dom') || /\breact\b/.test(id)) return 'vendor-react';
          if (id.includes('framer-motion')) return 'vendor-motion';
          if (id.includes('axios')) return 'vendor-http';
          if (id.includes('react-icons') || id.includes('lucide-react')) return 'vendor-icons';
        },
      },
    },
  },
})