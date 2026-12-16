import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build --mode preview-single` produces one self-contained HTML file
// (used for the hosted preview). The normal build is the installable PWA.
export default defineConfig(({ mode }) => {
  const single = mode === 'preview-single';
  return {
    plugins: [
      react(),
      single
        ? viteSingleFile()
        : VitePWA({
            registerType: 'autoUpdate',
            strategies: 'injectManifest',
            srcDir: 'src',
            filename: 'sw.ts',
            injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
            manifest: false, // we ship public/manifest.webmanifest (includes share_target)
          }),
    ],
    test: { environment: 'node' },
  };
});
