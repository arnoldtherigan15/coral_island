import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Coral Pal – Coral Island Companion',
        short_name: 'Coral Pal',
        description: 'Offline companion for Coral Island: altars, museum, townies, crops and cooking.',
        theme_color: '#14232b',
        background_color: '#14232b',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png}', 'data/core.json', 'data/lang-id.json', 'data/crafting.json', 'data/map.json', 'maps/*.webp'],
        globIgnores: ['icons/**', 'portraits/**', 'data/items/**'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(icons|portraits)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'images', expiration: { maxEntries: 3000 } },
          },
          {
            urlPattern: ({ url }) => /\/data\/items\//.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'item-details', expiration: { maxEntries: 3000 } },
          },
        ],
      },
    }),
  ],
});
