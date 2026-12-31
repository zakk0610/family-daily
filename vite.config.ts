import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(() => {
  const isSingle = process.env.SINGLE_FILE === 'true';
  return {
    base: './',
    plugins: [react(), ...(isSingle ? [viteSingleFile()] : [])],
    build: {
      outDir: isSingle ? 'dist-single' : 'dist',
      emptyOutDir: true,
    },
  };
});
