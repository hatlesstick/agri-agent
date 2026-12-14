import { Annotation, END, interrupt, MemorySaver, START, StateGraph, type BaseCheckpointSaver } from "@langchain/langgraph";

export type HelloRoute = "accept" | "ask_human";

const HelloState = Annotation.Root({
  question: Annotation<string>(),
  draft: Annotation<string>(),
  passed: Annotation<boolean>({ reducer: (_, next) => next, default: () => false }),
  route: Annotation<HelloRoute | "">({ reducer: (_, next) => next, default: () => "" }),
  answer: Annotation<string>({ reducer: (_, next) => next, default: () => "" }),
  approval: Annotation<string>({ reducer: (_, next) => next, default: () => "" }),
  trail: Annotation<string[]>({ reducer: (current, next) => [...current, ...next], default: () => [] }),
});

type HelloStateType = typeof HelloState.State;

function planner(): Partial<HelloStateType> {
  return { trail: ["planner"] };
}

function tester(state: HelloStateType): Partial<HelloStateType> {
  return { passed: !state.draft.includes("approval"), trail: ["tester"] };
}

function judge(state: HelloStateType): Partial<HelloStateType> {
  if (state.passed) return { route: "accept", answer: state.draft, trail: ["judge"] };
  return { route: "ask_human", trail: ["judge"] };
}

function human(): Partial<HelloStateType> {
  const approval = interrupt<{ reason: string }, string>({ reason: "approval needed" });
  return { approval, trail: ["human"] };
}

function routeAfterJudge(state: HelloStateType): "human" | typeof END {
  return state.route === "ask_human" ? "human" : END;
}

export function buildHelloGraph(checkpointer?: BaseCheckpointSaver) {
  return new StateGraph(HelloState)
    .addNode("planner", planner)
    .addNode("tester", tester)
    .addNode("judge", judge)
    .addNode("human", human)
    .addEdge(START, "planner")
    .addEdge("planner", "tester")
    .addEdge("tester", "judge")
    .addConditionalEdges("judge", routeAfterJudge)
    .addEdge("human", END)
    .compile({ checkpointer });
}

export async function runHelloGraph(input: { question: string; draft: string }) {
  const graph = buildHelloGraph(new MemorySaver());
  const state = await graph.invoke(input, { configurable: { thread_id: `hello-${input.question}` } });
  return { route: state.route, answer: state.answer, trail: state.trail };
}
