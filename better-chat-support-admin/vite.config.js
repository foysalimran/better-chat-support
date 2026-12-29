import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // React itself comes from WordPress (see rollupOptions.external); JSX
      // compiles to a small runtime on top of it. WordPress ships
      // react-jsx-runtime only from 6.6, and we support 6.2.
      "react/jsx-runtime": fileURLToPath(new URL("./src/lib/jsx-runtime.js", import.meta.url)),
      "react/jsx-dev-runtime": fileURLToPath(new URL("./src/lib/jsx-runtime.js", import.meta.url)),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 3000,
    strictPort: true,
    cors: true,
  },
  // Replace process.env references so the IIFE runs correctly in browsers
  // (build.lib mode does not auto-substitute these the way app mode does).
  define: {
    "process.env.NODE_ENV": '"production"',
  },
  build: {
    // Output to assets/ so JS goes to assets/js/ and CSS to assets/css/
    outDir: "./../src/Admin/assets",
    emptyOutDir: false,
    // lib mode extracts CSS to a separate file (prevents CSS-in-JS injection
    // that causes a full browser repaint and admin-menu flicker on page load).
    lib: {
      entry: "./src/main.jsx",
      name: "BetterChatSupportAdmin",
      formats: ["iife"],
    },
    rollupOptions: {
      // Use the React that WordPress loads (script handles `react` and
      // `react-dom`, React 18) instead of bundling a copy. Dashboard.php
      // declares them as dependencies. Plugin Check reports bundled React.
      external: ["react", "react-dom", "react-dom/client"],
      output: {
        globals: {
          react: "React",
          "react-dom": "ReactDOM",
          "react-dom/client": "ReactDOM",
        },
        entryFileNames: "js/better-chat-support-admin.js",
        // Name the extracted CSS file explicitly so Dashboard.php can enqueue it.
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith(".css")) {
            return "css/better-chat-support-admin.css";
          }
          return "assets/[name][extname]";
        },
      },
    },
  },
});
