# Pipeline trace pipeline-plan-build-a-premium-restaurant-website-with-2026-11-22T20-06-59-846Z

trace_id: 2d5923999f163b42
started: 2026-11-22T20:06:59.847Z
events: 9

| stage | implementation | parent | ms | status | note |
|---|---|---|---|---|---|
| request.ingest | `pipeline.mjs (deterministic)` | — | 0 | ok |  |
| plan.deterministic | `deterministicPlan()` | — | 0 | ok |  |
| model.inference | `ollama /api/generate (raw ChatML)` | 91803834-3147-41 | 0 | ok |  |
| plan.model | `ollama /api/generate (bounded JSON plan, validated)` | — | 11753 | ok |  |
| plan.merge | `deterministic + validated model plan (union)` | — | 0 | ok |  |
| retrieval.capabilities | `registry.mjs retrieve (MySQL) + calibrated CAPABILITY_SUPPORT policy` | — | 655 | ok |  |
| source.packages | `sourcePackage() over compiler contracts (token-budgeted)` | — | 1 | ok |  |
| knowledge.retrieve | `knowledge.mjs retrieve (MySQL FULLTEXT over knowledge_nodes)` | — | 224 | ok |  |
| composition.plan | `compose() — deterministic source-preserving mounts` | — | 0 | ok |  |

**request:** Build a premium restaurant website with an interactive menu, dish details and animated calls to action.
**mode:** plan
**plan:** ```json
{
  "request": "Build a premium restaurant website with an interactive menu, dish details and animated calls to action.",
  "appType": "restaurant",
  "pages": [
    "home",
    "menu",
    "dish detail"
  ],
  "features": [
    "hero",
    "menu browsing",
    "dish detail",
    "call to action"
  ],
  "backend": [
    "catalogue read API"
  ],
  "dataModels": [
    "products"
  ],
  "visual": [
    "responsive 375/768/1280",
    "token-based palette",
    "one h1 per page"
  ],
  "capabilities": [
    {
      "type": "nav",
      "label": "site navigation",
      "severity": "required"
    },
    {
      "type": "hero",
      "label": "hero section",
      "severity": "required"
    },
    {
      "type": "catalog",
      "label": "product collection",
      "severity": "required"
    },
    {
      "type": "detail",
      "label": "product detail",
      "severity": "required"
    },
    {
      "type": "cta",
      "label": "animated call to action",
      "severity": "required"
    },
    {
      "type": "footer",
      "label": "site footer",
      "severity": "required"
    }
  ],
  "missing": [
    "nav",
    "hero",
    "footer"
  ],
  "sources": {
    "appType": "deterministic",
    "capabilityTypes": "deterministic"
  }
}
```
**supported:** ```json
[
  {
    "type": "catalog",
    "id": "block.product-catalogue",
    "score": 20.530405282974243,
    "importPath": "@/components/blocks/product-catalogue"
  },
  {
    "type": "detail",
    "id": "block.product-detail",
    "score": 19.623376607894897,
    "importPath": "@/components/blocks/product-detail/product-detail"
  },
  {
    "type": "cta",
    "id": "block.magnetic-button",
    "score": 22.093024395406246,
    "importPath": "@/components/blocks/magnetic-button"
  }
]
```
**noMatch:** ```json
[
  {
    "type": "nav",
    "rejected": [
      {
        "id": "block.analytics-metrics",
        "score": 4.065164051949978,
        "reason": "no component in the registry declares \"nav\""
      }
    ]
  },
  {
    "type": "hero",
    "rejected": [
      {
        "id": "block.dish-orbit-carousel",
        "score": 2.3624762296676636,
        "reason": "no component in the registry declares \"hero\""
      },
      {
        "id": "block.web-shot-button",
        "score": 2.181238114833832,
        "reason": "no component in the registry declares \"hero\""
      },
      {
        "id": "block.magnetic-button",
        "score": 2,
        "reason": "no component in the registry declares \"hero\""
      }
    ]
  },
  {
    "type": "footer",
    "rejected": [
      {
        "id": "block.dish-orbit-carousel",
        "score": 0.3624762296676636,
        "reason": "no component in the registry declares \"footer\""
      },
      {
        "id": "block.product-catalogue",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"footer\""
      },
      {
        "id": "block.sushi-conveyor",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"footer\""
      }
    ]
  }
]
```
**packages:** ```json
[
  {
    "id": "block.product-catalogue",
    "version": "gate-c",
    "tokens": 351,
    "omitted": [
      "declarations"
    ]
  },
  {
    "id": "block.product-detail",
    "version": "1.0.0",
    "tokens": 317,
    "omitted": [
      "declarations"
    ]
  },
  {
    "id": "block.magnetic-button",
    "version": "gate-c",
    "tokens": 330,
    "omitted": [
      "declarations"
    ]
  }
]
```
**note:** plan/retrieval only; no generation
