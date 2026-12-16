import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { clearLegacySessionCookie } from "./cookies";
import { sdk } from "./sdk";
import { createPlace, deletePlace, getPlacesSnapshot, joinList, updatePlace } from "../places";

async function startServer() {
  const app = express();
  const server = createServer(app);

  app.use(createCorsMiddleware());
  app.use(clearLegacySessionCookie());

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerStorageProxy(app);
  registerOAuthRoutes(app);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  const statusFor = (error: unknown) => {
    const message = error instanceof Error ? error.message : "";
    if (message === "Not authenticated" || message.toLowerCase().includes("session")) return 401;
    if (message === "INVITE_NOT_FOUND") return 404;
    return 400;
  };
  const errorBody = (error: unknown, fallback: string) => ({ error: error instanceof Error ? error.message : fallback });

  app.get("/api/places", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      res.json(await getPlacesSnapshot(user.openId));
    } catch (error) {
      res.status(statusFor(error)).json(errorBody(error, "Places load failed"));
    }
  });

  app.post("/api/places", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      res.status(201).json(await createPlace(user.openId, req.body));
    } catch (error) {
      res.status(statusFor(error)).json(errorBody(error, "Place create failed"));
    }
  });

  app.patch("/api/places/:id", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      const updated = await updatePlace(user.openId, req.params.id, req.body);
      if (updated) res.json(updated);
      else res.status(404).json({ error: "Place not found" });
    } catch (error) {
      res.status(statusFor(error)).json(errorBody(error, "Place update failed"));
    }
  });

  app.delete("/api/places/:id", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      res.json(await deletePlace(user.openId, req.params.id));
    } catch (error) {
      res.status(statusFor(error)).json(errorBody(error, "Place delete failed"));
    }
  });

  app.post("/api/places/join", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      res.json(await joinList(user.openId, req.body?.code));
    } catch (error) {
      res.status(statusFor(error)).json(errorBody(error, "Join failed"));
    }
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  const port = parseInt(process.env.PORT || "3000");
  server.listen(port, () => {
    console.log("[api] server listening");
  });
}

startServer().catch(() => {
  console.error("[api] server failed to start");
});
