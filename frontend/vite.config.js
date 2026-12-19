import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Serves frontend/deployment.json (written by scripts/deploy.js) in dev and copies it on build.
function deploymentJsonPlugin() {
  const depPath = path.resolve(__dirname, "deployment.json");
  return {
    name: "chainfund-deployment-json",
    configureServer(server) {
      server.middlewares.use("/deployment.json", (_req, res) => {
        if (!fs.existsSync(depPath)) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: "deployment.json not found" }));
          return;
        }
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        res.end(fs.readFileSync(depPath, "utf8"));
      });
    },
    closeBundle() {
      const outDir = path.resolve(__dirname, "dist");
      if (fs.existsSync(depPath) && fs.existsSync(outDir)) {
        fs.copyFileSync(depPath, path.join(outDir, "deployment.json"));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), deploymentJsonPlugin()],
  server: { port: 8000, strictPort: false },
});

