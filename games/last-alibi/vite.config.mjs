import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { localRooms } from "./server/local.mjs";

function attachRooms(server) {
  const { middleware, close } = localRooms(server.config.root);
  server.middlewares.use("/api/room", middleware);
  server.httpServer?.once("close", close);
}

export default defineConfig({
  server: { host: "127.0.0.1", cors: false },
  preview: { host: "127.0.0.1", cors: false },
  plugins: [
    react(),
    {
      name: "local-rooms",
      configureServer: attachRooms,
      configurePreviewServer: attachRooms,
    },
  ],
});
