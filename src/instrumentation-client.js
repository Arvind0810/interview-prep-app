import { initBotId } from "botid/client/core";

// Vercel BotID: attaches invisible challenge headers to these requests, which the matching handlers verify with
// checkBotId() (src/lib/botGuard.js). A route listed here but not checked is unprotected; a route checked but not
// listed here rejects every browser. Keep the two in sync.
initBotId({
  protect: [
    { path: "/api/interview", method: "POST" },        // Gemini interview turns (spends quota)
    { path: "/api/interview/grade", method: "POST" },  // Gemini grading
    { path: "/api/progress", method: "*" },            // cloud sync read and write
    { path: "/api/progress/live", method: "POST" },
    { path: "/api/files", method: "*" },               // uploads
    { path: "/auth/sign-in", method: "POST" },         // server action posted from the sign-in page
    { path: "/auth/sign-up", method: "POST" },         // server action posted from the sign-up page
  ],
});
