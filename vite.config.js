import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import KantonBSDesignsystemPlugin from "@kanton-basel-stadt/designsystem/vite";

export default defineConfig(() => {
  return {
    /** One copy of Vite/Kit/Svelte — mixed versions break `$app/*` SSR resolution. */
    resolve: {
      dedupe: ["svelte", "@sveltejs/kit"],
    },
    optimizeDeps: {
      /**
       * Keep SvelteKit defaults (merged by Vite) + exclude svelte-select so esbuild
       * does not try to load raw `.svelte` from node_modules.
       */
      exclude: ["svelte-select", "@sveltejs/kit", "$app", "$env"],
    },
    plugins: [
      sveltekit(),
      KantonBSDesignsystemPlugin({
        iconOptions: { compiler: "svelte" },
        tailwindOptions: {
          config: {
            content: ["./src/**/*.{html,js,svelte,ts,json}"],
          },
        },
      }),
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
