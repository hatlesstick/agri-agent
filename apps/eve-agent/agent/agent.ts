import { defineAgent } from "eve";
import { mockModel } from "eve/evals";

const FIELD_ID = "field-north";
const FIELD_NAME = "North field";

type SprayOutput = { canSpray?: boolean; bestWindow?: { from: string; to: string } | null };

const useMock = process.env.EVE_EVAL_MOCK_MODEL === "1";

export default defineAgent({
  model: useMock
    ? mockModel(({ lastUserMessage, toolResults }) => {
        const date = (lastUserMessage ?? "").match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? "";
        const last = toolResults.at(-1);
        if (!last) {
          return { toolCalls: [{ name: "eve__search", input: { query: "agri__" } }] };
        }
        if (last.name === "eve__search") {
          return { toolCalls: [{ name: "eve__tool", input: { name: "agri__sprayWindow", input: { fieldId: FIELD_ID, date } } }] };
        }
        const output = (last.output ?? {}) as SprayOutput;
        if (output.canSpray && output.bestWindow) {
          return `${FIELD_NAME} can be sprayed on ${date}. Best window: ${output.bestWindow.from.slice(11)} to ${output.bestWindow.to.slice(11)}.`;
        }
        return `${FIELD_NAME} cannot be sprayed on ${date}.`;
      })
    : "google/gemini-2.5-flash-lite",
  reasoning: "low",
});
