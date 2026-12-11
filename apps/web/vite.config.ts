import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // Fail instead of switching ports: the API's CORS origin is http://localhost:5173.
  server: { port: 5173, strictPort: true },
});
