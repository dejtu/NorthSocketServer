import { serve } from "@hono/node-server";
import { Hono } from "hono";
import type { Server as HTTPServer } from "node:http";
import { initSocketServer } from "./socket_io.js";
import "dotenv/config";

const socketApp = new Hono();

socketApp.get("/health", (c) => c.json({ status: "socket_server_up" }));

const port = process.env.SOCKET_PORT || 3000;

const server = serve(
  {
    fetch: socketApp.fetch,
    port: Number(port),
  },
  (info) => {
    console.log(`Socket server running on http://localhost:${info.port}`);
  }
);

const io = initSocketServer(server as HTTPServer);