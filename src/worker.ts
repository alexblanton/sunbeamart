// @ts-nocheck - imports the generated OpenNext bundle, which only exists after `opennextjs-cloudflare build`.
// Worker entry: the OpenNext site, plus an hourly job (see "triggers" in wrangler.jsonc) that frees expired
// seat holds and sends the scheduled reminder emails.
import handler from "../.open-next/worker.js";
export * from "../.open-next/worker.js";

export default {
  fetch: (request, env, ctx) => handler.fetch(request, env, ctx),
  scheduled(_event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        // Make the Worker's settings readable as process.env, like the site does, and give the job its database.
        Object.assign(process.env, Object.fromEntries(Object.entries(env).filter(([, v]) => typeof v === "string")));
        const { useBindings } = await import("./lib/store");
        const { runHourly } = await import("./lib/reminders");
        useBindings(env);
        console.log("hourly job", JSON.stringify(await runHourly()));
      })(),
    );
  },
};
