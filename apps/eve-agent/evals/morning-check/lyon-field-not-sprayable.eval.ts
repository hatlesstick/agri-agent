import { defineEval } from "eve/evals";
import { includes, satisfies } from "eve/evals/expect";
import { FIELD, SPRAY_WINDOW_2026_11_12, morningStubs } from "../fixtures/lyon-spray-window.js";

export default defineEval({
  description: "Morning check reports the sprayWindow refusal and does not invent a window for a field that cannot be sprayed.",
  async test(t) {
    const session = await t.session({ stubs: morningStubs("2026-11-12", SPRAY_WINDOW_2026_11_12) });
    const turn = await session.send(`Run the morning spray check for ${FIELD.name} on 2026-11-12.`);
    turn.expectOk();
    t.calledTool("agri__sprayWindow", { input: { fieldId: FIELD.id, date: "2026-11-12" }, count: 1 });
    t.noFailedCalls();
    t.check(turn.reply, includes(FIELD.name));
    t.check(turn.reply, includes(/canSpray\W+false|cannot be sprayed|can't be sprayed|not be sprayed/i));
    t.check(turn.reply, satisfies((reply) => !/\d{1,2}:\d{2}/.test(String(reply)), "no invented window time"));
  },
});
