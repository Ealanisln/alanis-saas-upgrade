/**
 * This configuration file lets you run `$ sanity [command]` in this folder
 * Go to https://www.sanity.io/docs/cli to learn more.
 **/
import { defineCliConfig } from "sanity/cli";

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;

export default defineCliConfig({
  api: { projectId, dataset },
  // Never let `sanity build` / `sanity deploy` emit an auto-updating Studio.
  // Auto-updates work by injecting an import map that loads `sanity` from
  // https://sanity-cdn.com at runtime — code that bypasses pnpm-lock.yaml, and
  // that the /studio CSP in next.config.js deliberately refuses to execute.
  // The Studio served at /studio is bundled by Next and is already pinned;
  // this only guards the CLI build path.
  deployment: { autoUpdates: false },
});
