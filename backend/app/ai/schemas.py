"""Gemini responseSchema definitions.

Every schema here must stay in lockstep with the Pydantic contract it feeds in
app.models. Anything Pydantic enforces (item counts, enum members, numeric
bounds) belongs here too, so constrained decoding produces a valid object
instead of a ValidationError and a wasted retry.

String length limits are deliberately left out: the API enforces maxLength by
cutting the token stream mid-string, which yields unparseable JSON. Those limits
are stated in the prompts and guarded by Pydantic instead.
"""

from typing import Any

from app.models import CompletionMode, RoadmapActionType

# Gemini uses upper-case type names; OpenAI-compatible APIs use JSON Schema.
_JSON_TYPES = {
    "OBJECT": "object",
    "STRING": "string",
    "ARRAY": "array",
    "INTEGER": "integer",
    "NUMBER": "number",
    "BOOLEAN": "boolean",
}
# Strict constrained decoding supports only a small keyword set. Item counts and
# string lengths are dropped here and enforced by the prompt plus Pydantic.
_STRICT_KEYWORDS = ("enum", "minimum", "maximum", "description")


def _nullable(node: dict[str, Any]) -> dict[str, Any]:
    kind = node.get("type")
    return {**node, "type": [kind, "null"]} if isinstance(kind, str) else node


def to_strict_json_schema(node: dict[str, Any]) -> dict[str, Any]:
    """Convert a Gemini responseSchema into a strict-mode JSON Schema.

    Strict mode requires every property to appear in `required` and every object
    to set `additionalProperties: false`, so genuinely optional fields are
    expressed as nullable unions instead.
    """
    kind = _JSON_TYPES.get(node.get("type", ""), node.get("type"))
    converted: dict[str, Any] = {"type": kind}
    for keyword in _STRICT_KEYWORDS:
        if keyword in node:
            converted[keyword] = node[keyword]

    if kind == "object":
        properties = node.get("properties") or {}
        required = node.get("required") or []
        converted["properties"] = {
            name: (
                to_strict_json_schema(value)
                if name in required
                else _nullable(to_strict_json_schema(value))
            )
            for name, value in properties.items()
        }
        converted["required"] = list(properties)
        converted["additionalProperties"] = False
    elif kind == "array":
        converted["items"] = to_strict_json_schema(node["items"])

    return _nullable(converted) if node.get("nullable") else converted

ROADMAP = {
    "type": "OBJECT",
    "required": ["title", "summary", "weeks"],
    "properties": {
        "title": {"type": "STRING"},
        "summary": {"type": "STRING"},
        "weeks": {
            "type": "ARRAY",
            "minItems": 4,
            "maxItems": 4,
            "items": {
                "type": "OBJECT",
                "required": ["week", "title", "outcome", "tasks"],
                "properties": {
                    "week": {"type": "INTEGER", "minimum": 1, "maximum": 4},
                    "title": {"type": "STRING"},
                    "outcome": {"type": "STRING"},
                    "tasks": {
                        "type": "ARRAY",
                        "minItems": 3,
                        "maxItems": 3,
                        "items": {
                            "type": "OBJECT",
                            "required": [
                                "title",
                                "description",
                                "actionType",
                                "completionMode",
                                "estimatedMinutes",
                                "required",
                            ],
                            "properties": {
                                "title": {"type": "STRING"},
                                "description": {"type": "STRING"},
                                "actionType": {
                                    "type": "STRING",
                                    "enum": [member.value for member in RoadmapActionType],
                                },
                                "completionMode": {
                                    "type": "STRING",
                                    "enum": [member.value for member in CompletionMode],
                                },
                                "estimatedMinutes": {
                                    "type": "INTEGER",
                                    "minimum": 5,
                                    "maximum": 180,
                                },
                                "required": {"type": "BOOLEAN"},
                            },
                        },
                    },
                },
            },
        },
    },
}

GOAL_SUGGESTIONS = {
    "type": "OBJECT",
    "required": ["suggestions"],
    "properties": {
        "suggestions": {
            "type": "ARRAY",
            "minItems": 3,
            "maxItems": 3,
            "items": {"type": "STRING"},
        }
    },
}

GOAL_VALIDATION = {
    "type": "OBJECT",
    "required": ["valid", "reason"],
    "properties": {
        "valid": {"type": "BOOLEAN"},
        "reason": {"type": "STRING"},
        "normalizedGoal": {"type": "STRING", "nullable": True},
    },
}

IDEA = {
    "type": "OBJECT",
    "required": ["title", "summary", "type", "themes", "possibleAngles"],
    "properties": {
        "title": {"type": "STRING"},
        "summary": {"type": "STRING"},
        "type": {"type": "STRING"},
        "themes": {"type": "ARRAY", "minItems": 1, "items": {"type": "STRING"}},
        "possibleAngles": {
            "type": "ARRAY",
            "minItems": 3,
            "maxItems": 3,
            "items": {"type": "STRING"},
        },
    },
}

DIRECTIONS = {
    "type": "OBJECT",
    "required": ["directions"],
    "properties": {
        "directions": {
            "type": "ARRAY",
            "minItems": 3,
            "maxItems": 3,
            "items": {
                "type": "OBJECT",
                "required": ["title", "format", "audience", "rationale", "hook"],
                "properties": {
                    "title": {"type": "STRING"},
                    "format": {"type": "STRING"},
                    "audience": {"type": "STRING"},
                    "rationale": {"type": "STRING"},
                    "hook": {"type": "STRING"},
                },
            },
        }
    },
}

PLAN = {
    "type": "OBJECT",
    "required": ["title", "totalMinutes", "tasks"],
    "properties": {
        "title": {"type": "STRING"},
        "totalMinutes": {"type": "INTEGER", "minimum": 1},
        "tasks": {
            "type": "ARRAY",
            "minItems": 3,
            "maxItems": 5,
            "items": {
                "type": "OBJECT",
                "required": ["title", "minutes", "day", "type"],
                "properties": {
                    "title": {"type": "STRING"},
                    "minutes": {"type": "INTEGER", "minimum": 1},
                    "day": {"type": "STRING"},
                    "type": {"type": "STRING"},
                },
            },
        },
    },
}

PULSE = {
    "type": "OBJECT",
    "required": ["disclaimer", "signals"],
    "properties": {
        "disclaimer": {"type": "STRING"},
        "signals": {
            "type": "ARRAY",
            "minItems": 2,
            "maxItems": 2,
            "items": {
                "type": "OBJECT",
                "required": ["title", "type", "fit", "why", "recommendation"],
                "properties": {
                    "title": {"type": "STRING"},
                    "type": {"type": "STRING"},
                    "fit": {"type": "INTEGER", "minimum": 0, "maximum": 100},
                    "why": {"type": "STRING"},
                    "recommendation": {"type": "STRING"},
                },
            },
        },
    },
}

PRACTICE = {
    "type": "OBJECT",
    "required": ["score", "transcript", "strengths", "improvements", "nextTakePrompt"],
    "properties": {
        "score": {"type": "INTEGER", "minimum": 0, "maximum": 100},
        "transcript": {"type": "STRING"},
        "strengths": {
            "type": "ARRAY",
            "minItems": 2,
            "maxItems": 2,
            "items": {"type": "STRING"},
        },
        "improvements": {
            "type": "ARRAY",
            "minItems": 1,
            "maxItems": 2,
            "items": {"type": "STRING"},
        },
        "nextTakePrompt": {"type": "STRING"},
    },
}

PREPUBLISH = {
    "type": "OBJECT",
    "required": ["score", "ready", "checks", "suggestedRevision", "safetyNote"],
    "properties": {
        "score": {"type": "INTEGER", "minimum": 0, "maximum": 100},
        "ready": {"type": "BOOLEAN"},
        "checks": {
            "type": "OBJECT",
            "required": ["hook", "clarity", "audienceFit", "caption"],
            "properties": {
                key: {
                    "type": "OBJECT",
                    "required": ["score", "feedback"],
                    "properties": {
                        "score": {"type": "INTEGER", "minimum": 0, "maximum": 100},
                        "feedback": {"type": "STRING"},
                    },
                }
                for key in ["hook", "clarity", "audienceFit", "caption"]
            },
        },
        "suggestedRevision": {"type": "STRING"},
        "safetyNote": {"type": "STRING"},
    },
}

# Deliberately two strings and nothing else. The recovery schedule is computed
# in app/scheduling.py before this call is made, so the model is given no field
# through which it could move a date, resize a block, or name a task id.
RECOVERY_COPY = {
    "type": "OBJECT",
    "required": ["headline", "rationale"],
    "properties": {
        "headline": {"type": "STRING"},
        "rationale": {"type": "STRING"},
    },
}
