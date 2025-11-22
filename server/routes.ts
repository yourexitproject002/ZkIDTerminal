import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";

export function registerRoutes(app: Express): Server {
  // Setup authentication routes: /api/register, /api/login, /api/logout, /api/user
  setupAuth(app);

  // Additional API routes can be added here
  // All routes should be prefixed with /api

  const httpServer = createServer(app);

  return httpServer;
}
