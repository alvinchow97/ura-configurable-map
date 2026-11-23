import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Env files live at the repo root (.env / .env.example), shared with the API.
const ENV_DIR = "../..";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ENV_DIR, "");
  return {
    plugins: [react()],
    envDir: ENV_DIR,
    server: {
      // Dev: the browser calls /api on the Vite origin and Vite forwards to the API, so
      // there's no CORS to configure. Production: serve both behind one origin (reverse
      // proxy) or set VITE_API_BASE_URL and enable CORS on the API.
      proxy: {
        "/api": { target: `http://localhost:${env.API_PORT || "3000"}` },
      },
    },
  };
});
