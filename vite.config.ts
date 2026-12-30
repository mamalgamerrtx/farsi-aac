import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { version } from './package.json'
import { aboutPage } from './scripts/about-page.ts'
import { voiceBytes, voicePacks } from './scripts/voice-packs.ts'

export default defineConfig({
  // Relative paths, so the built app also works from a subfolder.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version), __VOICE_BYTES__: voiceBytes() },
  // The board, and the page that says what it is.
  build: { rolldownOptions: { input: ['index.html', 'about.html'] } },
  plugins: [
    react(),
    voicePacks(),
    aboutPage(),
    // Makes the list of files that src/sw.ts saves, and the file that tells a phone the app's name and icon.
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // src/lib/appFiles.ts does this.
      injectRegister: null,
      // Everything but the voices. Those are saved by src/lib/voices.ts, and most of them only when asked for.
      // Mana's small files are here too, so that she works offline once lib/mana.ts has her big ones.
      // preview.png is only for the apps that show a shared link, and google….html only for Google.
      injectManifest: { globPatterns: ['**/*.{html,js,mjs,css,svg,png,woff2,webmanifest}'], globIgnores: ['preview.png', 'google*.html'] },
      manifest: {
        id: './',
        name: 'Gooya',
        short_name: 'Gooya',
        description: 'A calm right-to-left Farsi communication board.',
        lang: 'fa',
        dir: 'rtl',
        display: 'standalone',
        background_color: '#f2f3f0',
        theme_color: '#f2f3f0',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-full-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom', setupFiles: './src/test-setup.ts' },
})
