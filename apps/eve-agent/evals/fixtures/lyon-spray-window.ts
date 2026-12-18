import type { ToolStub, ToolStubOutcome } from "eve/evals";

type ToolResponse = NonNullable<ToolStubOutcome["response"]>;

export const FIELD = { id: "field-north", name: "North field", crop: "wheat", areaHa: 42 } as const;

export const LISTED_FIELDS = { fields: [FIELD] } as const;

export const SPRAY_WINDOW_2026_11_11 = {
    "city": "Lyon",
    "date": "2026-11-11",
    "timezone": "Europe/Paris",
    "canSpray": true,
    "bestWindow": {
      "from": "2026-11-11T14:00",
      "to": "2026-11-11T19:00",
      "hours": 5
    },
    "windows": [
      {
        "from": "2026-11-11T14:00",
        "to": "2026-11-11T19:00",
        "hours": 5
      }
    ],
    "rejectedReasons": {
      "delta_t_out_of_range": 17,
      "inversion_risk": 6,
      "insufficient_data": 4,
      "precipitation_nearby": 11,
      "wind_too_low": 5
    }
  } as const;

export const SPRAY_WINDOW_2026_11_12 = {
    "city": "Lyon",
    "date": "2026-11-12",
    "timezone": "Europe/Paris",
    "canSpray": false,
    "bestWindow": null,
    "windows": [],
    "rejectedReasons": {
      "wind_too_low": 11,
      "delta_t_out_of_range": 24,
      "inversion_risk": 9,
      "precipitation_nearby": 22,
      "wind_too_high": 4
    }
  } as const;

export function morningStubs(date: string, output: ToolResponse): ToolStub[] {
  return [
    { id: "list-fields", tool: "agri__listFields", outcome: { response: LISTED_FIELDS } },
    {
      id: "spray-window",
      tool: "agri__sprayWindow",
      match: { fieldId: { const: FIELD.id }, date: { const: date } },
      outcome: { response: output },
    },
  ];
}
