import "server-only";
import { checkBotId } from "botid/server";

// Vercel BotID verdict for the current request. Only works on Vercel (it needs the request context and OIDC token);
// in `next dev` it always reports a human. Each caller's route must also be listed in src/instrumentation-client.js.
// BOTID_DEV_VERDICT=BAD-BOT (or HUMAN, GOOD-BOT) forces a verdict in `next dev` to test the blocked path locally;
// BotID ignores developmentOptions outside development.
const DEV_VERDICT = process.env.BOTID_DEV_VERDICT;
const isBotRequest = async () =>
  (await checkBotId(DEV_VERDICT ? { developmentOptions: { bypass: DEV_VERDICT } } : undefined)).isBot;

// For Route Handlers: a 403 response for bots, or null to carry on.
export async function rejectBots() {
  return (await isBotRequest()) ? Response.json({ error: "Access denied" }, { status: 403 }) : null;
}

// For server actions, which return state to the form instead of a Response.
export async function isBot() {
  return isBotRequest();
}
