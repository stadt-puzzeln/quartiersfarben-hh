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
    },
    server: {
      fs: {
        strict: false,
      },
    },
  };
});
