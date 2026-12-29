import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { resolve } from "node:path";

// Two classic (non-module) scripts, built one at a time:
//   launcher.js – tiny, no framework, loaded on every page
//   chat.js     – the chat window (Preact), loaded by the launcher on first use
export default defineConfig(({ mode }) => ({
  plugins: mode === "chat" ? [preact()] : [],
  build: {
    outDir: resolve(__dirname, "../src/Frontend/assets/widget"),
    emptyOutDir: mode === "launcher",
    target: "es2018",
    lib: {
      entry: resolve(__dirname, `src/${mode}.js`),
      name: mode === "chat" ? "BCSChatApp" : "BCSLauncher",
      formats: ["iife"],
      fileName: () => `${mode}.js`,
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
}));
