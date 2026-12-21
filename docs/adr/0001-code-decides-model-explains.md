# 0001: Code decides, the model explains

## Context
Spraying decisions depend on wind, rain, temperature and humidity against thresholds. A wrong "can spray" costs a crop or breaks a label. Language models are fluent but not reliable at repeated numeric rules, and their output changes between runs.

## Decision
- The spray window and the yes/no verdict come from `assessSprayDay`, a pure function in `apps/api/src/modules/spray-rules`.
- The model chooses tools and explains the result in the user's language. The spray-check endpoint overwrites any model-supplied decision with the tool result, and returns an error if `sprayWindow` was not called.
- Tools return data, and external failures are data too (`{ error: "weather_unavailable" }`), so the model explains instead of guessing.

## Alternatives considered
- **Model decides from the forecast.** Fast to build; rejected because results vary between runs and cannot be unit-tested as rules.
- **Model decides, code checks afterwards.** Rejected: a disagreement would have no clear winner.

## Consequences
- Rules are tested with plain unit tests and fixed weather fixtures; evals check the model's tool choice and wording, not the verdict.
- Changing a threshold is a code change with review, not a prompt change.
- The rules are deliberately simple (mean wind, no gusts or Delta T yet). Their limits are listed in [tech-debt.md](../tech-debt.md).
