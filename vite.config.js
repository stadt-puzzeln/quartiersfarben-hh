import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig(() => {
  return {
    /** One copy of Vite/Kit/Svelte — mixed versions break `$app/*` SSR resolution. */
    resolve: {
      dedupe: ["svelte", "@sveltejs/kit"],
    },
    plugins: [
      sveltekit(),
    ],
    build: {
      chunkSizeWarningLimit: 1300,
      // MapLibre runs part of its code in a Web Worker built from a string. Lowering class
      // fields for older targets injects esbuild's __publicField helper, which the worker
      // doesn't have ("… is not defined" as soon as a GeoJSON source is used).
      target: "es2022",
    },
    // same for the dev server's pre-bundled dependencies
    optimizeDeps: {
      esbuildOptions: { target: "es2022" },
    },
    server: {
      fs: {
        strict: false,
      },
    },
  };
});
