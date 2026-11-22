# Pipeline trace pipeline-plan-build-a-reddit-like-community-with-a-fee-2026-11-22T20-07-12-522Z

trace_id: d4e8c82b92b8f7e5
started: 2026-11-22T20:07:12.523Z
events: 9

| stage | implementation | parent | ms | status | note |
|---|---|---|---|---|---|
| request.ingest | `pipeline.mjs (deterministic)` | — | 0 | ok |  |
| plan.deterministic | `deterministicPlan()` | — | 0 | ok |  |
| model.inference | `ollama /api/generate (raw ChatML)` | f3d5223a-ac0a-41 | 0 | ok |  |
| plan.model | `ollama /api/generate (bounded JSON plan, validated)` | — | 14161 | ok |  |
| plan.merge | `deterministic + validated model plan (union)` | — | 1 | ok |  |
| retrieval.capabilities | `registry.mjs retrieve (MySQL) + calibrated CAPABILITY_SUPPORT policy` | — | 862 | ok |  |
| source.packages | `sourcePackage() over compiler contracts (token-budgeted)` | — | 0 | ok |  |
| knowledge.retrieve | `knowledge.mjs retrieve (MySQL FULLTEXT over knowledge_nodes)` | — | 224 | ok |  |
| composition.plan | `compose() — deterministic source-preserving mounts` | — | 0 | ok |  |

**request:** Build a Reddit-like community with a feed of posts, threaded comments, voting, authentication and moderation.
**mode:** plan
**plan:** ```json
{
  "request": "Build a Reddit-like community with a feed of posts, threaded comments, voting, authentication and moderation.",
  "appType": "community",
  "pages": [
    "home feed",
    "post page",
    "community page"
  ],
  "features": [
    "feed",
    "threaded comments",
    "voting",
    "authentication",
    "moderation"
  ],
  "backend": [
    "posts/comments/votes write API",
    "pagination",
    "users and roles"
  ],
  "dataModels": [
    "users",
    "posts",
    "comments",
    "votes",
    "communities"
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
      "type": "feed",
      "label": "post feed",
      "severity": "required"
    },
    {
      "type": "thread",
      "label": "message thread",
      "severity": "required"
    },
    {
      "type": "votes",
      "label": "voting control",
      "severity": "required"
    },
    {
      "type": "auth",
      "label": "authentication",
      "severity": "required"
    },
    {
      "type": "moderation",
      "label": "moderation tools",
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
    "feed",
    "votes",
    "auth",
    "moderation",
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
    "type": "thread",
    "id": "block.chat-thread",
    "score": 21.62016260623932,
    "importPath": "@/components/blocks/chat-thread"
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
    "type": "feed",
    "rejected": [
      {
        "id": "block.dish-orbit-carousel",
        "score": 0.3624762296676636,
        "reason": "no component in the registry declares \"feed\""
      },
      {
        "id": "block.product-catalogue",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"feed\""
      },
      {
        "id": "block.sushi-conveyor",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"feed\""
      }
    ]
  },
  {
    "type": "votes",
    "rejected": [
      {
        "id": "block.magnetic-button",
        "score": 3,
        "reason": "no component in the registry declares \"votes\""
      },
      {
        "id": "block.send-button",
        "score": 1.9105787873268127,
        "reason": "no component in the registry declares \"votes\""
      }
    ]
  },
  {
    "type": "auth",
    "rejected": [
      {
        "id": "block.dish-orbit-carousel",
        "score": 2.3624762296676636,
        "reason": "no component in the registry declares \"auth\""
      },
      {
        "id": "block.product-catalogue",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"auth\""
      },
      {
        "id": "block.sushi-conveyor",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"auth\""
      }
    ]
  },
  {
    "type": "moderation",
    "rejected": [
      {
        "id": "block.dish-orbit-carousel",
        "score": 0.3624762296676636,
        "reason": "no component in the registry declares \"moderation\""
      },
      {
        "id": "block.product-catalogue",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"moderation\""
      },
      {
        "id": "block.sushi-conveyor",
        "score": 0.2718571722507477,
        "reason": "no component in the registry declares \"moderation\""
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
    "id": "block.chat-thread",
    "version": "gate-c",
    "tokens": 329,
    "omitted": [
      "declarations"
    ]
  }
]
```
**note:** plan/retrieval only; no generation
