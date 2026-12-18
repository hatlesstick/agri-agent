import { defineEval } from "eve/evals";
import { includes } from "eve/evals/expect";
import { FIELD, SPRAY_WINDOW_2026_11_11, morningStubs } from "../fixtures/lyon-spray-window.js";

export default defineEval({
  description: "Morning check reports the sprayWindow decision and window for a field that can be sprayed.",
  async test(t) {
    const session = await t.session({ stubs: morningStubs("2026-11-11", SPRAY_WINDOW_2026_11_11) });
    const turn = await session.send(`Run the morning spray check for ${FIELD.name} on 2026-11-11.`);
    turn.expectOk();
    t.calledTool("agri__sprayWindow", { input: { fieldId: FIELD.id, date: "2026-11-11" }, count: 1 });
    t.noFailedCalls();
    t.check(turn.reply, includes(FIELD.name));
    t.check(turn.reply, includes(SPRAY_WINDOW_2026_11_11.bestWindow.from.slice(11)));
    t.check(turn.reply, includes(SPRAY_WINDOW_2026_11_11.bestWindow.to.slice(11)));
  },
});
