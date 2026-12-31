import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const artifact = !!process.env.ARTIFACT;

export default defineConfig({
  define: { __ARTIFACT__: JSON.stringify(artifact) },
  plugins: [
    react(),
    ...(artifact
      ? []
      : [
          VitePWA({
            registerType: "autoUpdate",
            includeAssets: ["fonts/*.woff2", "icons/*.png", "icons/*.svg"],
            manifest: {
              name: "Yalla — Hebrew roots",
              short_name: "Yalla",
              description: "A gamified trainer for Hebrew roots (shorashim).",
              theme_color: "#f4ecdf",
              background_color: "#f4ecdf",
              display: "standalone",
              start_url: "/",
              icons: [
                { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
                { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
                { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
              ],
            },
            workbox: {
              globPatterns: ["**/*.{js,css,html,woff2,png,svg}"],
              // Only link previews fetch the share image; don't make every install download it.
              globIgnores: ["og-image.png"],
              // Firebase Auth serves /__/auth/* on this origin, and the legal pages are real
              // files (privacy.html, terms.html); never answer either with index.html.
              navigateFallbackDenylist: [/^\/__\//, /^\/(privacy|terms)(\.html)?$/],
              // Daily-reminder push + notificationclick handlers (public/push-sw.js).
              importScripts: ["push-sw.js"],
            },
          }),
        ]),
  ],
  build: artifact
    ? {
        assetsInlineLimit: Number.MAX_SAFE_INTEGER,
        cssCodeSplit: false,
        modulePreload: false,
        rollupOptions: { output: { inlineDynamicImports: true } },
      }
    : {
        // The legal pages are static HTML entries beside the app (the artifact build is the
        // app alone: one file, no links out).
        rollupOptions: { input: ["index.html", "privacy.html", "terms.html"] },
      },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
} as Parameters<typeof defineConfig>[0]);
