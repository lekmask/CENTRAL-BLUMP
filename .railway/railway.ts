import { defineRailway, project, service, github } from "railway/iac";

// This service is a scaffold only: it is not the production Blomp/Supabase backend.
// Run "railway config plan" first; do not apply while the workspace is on trial billing.
export default defineRailway(() => {
  const api = service("CENTRAL BLUMP API (scaffold)", {
    source: github("lekmask/CENTRAL-BLUMP", { branch: "main" }),
    build: {
      builder: "RAILPACK",
      watchPatterns: ["apps/api/**", "package.json", "package-lock.json"],
    },
    start: "node apps/api/src/server.mjs",
    healthcheck: "/health",
    healthcheckTimeout: 60,
  });

  return project("CENTRAL-BLUMP", {
    resources: [api],
  });
});
