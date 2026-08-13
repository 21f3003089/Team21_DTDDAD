"""The catalogue of creator themes, and starter goals for each.

Two reasons this is a fixed list rather than free text:

* **Onboarding stops costing a model call.** Goal suggestions used to require a
  Gemini round trip before the creator could answer the hardest question on the
  form. Picking a theme now yields three usable goals instantly, and the model
  is only asked when the creator wants something bespoke.
* **A theme is a durable fact about the creator**, not a sentence. It is what a
  pivot changes, what the Vault groups by, and what future starter ideas key
  off. A free-text field cannot be any of those things reliably.

The optional detail field carries the specificity a list cannot ("budgeting for
first-time earners"), and the two are combined into the human-readable `niche`
that prompts and the UI already use.
"""

from __future__ import annotations

from typing import Any

# What "a post" is called on each platform, so one goal template serves both.
PLATFORM_FORMAT = {"Instagram": "carousels", "YouTube": "videos"}
# Singular, for the templates that talk about one post a week.
PLATFORM_FORMAT_ONE = {"Instagram": "carousel", "YouTube": "video"}
DEFAULT_FORMAT = "posts"
DEFAULT_FORMAT_ONE = "post"

OTHER_THEME_ID = "other"

THEMES: list[dict[str, Any]] = [
    {
        "id": "personal_finance",
        "label": "Personal finance",
        "examples": "budgeting, saving, first salary, tax basics",
        "goalTemplates": [
            "Publish 4 beginner-friendly money {format} in 4 weeks",
            "Turn 6 real money questions into 3 published {format} in 4 weeks",
            "Publish 1 {one} a week explaining one money decision I made",
        ],
    },
    {
        "id": "gaming",
        "label": "Gaming",
        "examples": "reviews, guides, highlights, commentary",
        "goalTemplates": [
            "Publish 4 gameplay {format} with a clear tip in each, in 4 weeks",
            "Publish 3 short guide {format} for one game in 4 weeks",
            "Record and publish 1 {one} a week for 4 weeks",
        ],
    },
    {
        "id": "beauty",
        "label": "Beauty and makeup",
        "examples": "routines, product honesty, technique",
        "goalTemplates": [
            "Publish 4 honest product or routine {format} in 4 weeks",
            "Publish 3 technique {format} breaking down one look each, in 4 weeks",
            "Publish 1 {one} a week from my real routine for 4 weeks",
        ],
    },
    {
        "id": "fitness",
        "label": "Fitness and health",
        "examples": "training, form, recovery, beginner routines",
        "goalTemplates": [
            "Publish 4 beginner-friendly training {format} in 4 weeks",
            "Publish 3 form-check {format} covering one movement each, in 4 weeks",
            "Publish 1 {one} a week from my own training for 4 weeks",
        ],
    },
    {
        "id": "food",
        "label": "Food and cooking",
        "examples": "recipes, techniques, budget meals",
        "goalTemplates": [
            "Publish 4 simple recipe {format} in 4 weeks",
            "Publish 3 technique {format} teaching one skill each, in 4 weeks",
            "Publish 1 budget-meal {one} a week for 4 weeks",
        ],
    },
    {
        "id": "tech",
        "label": "Tech and gadgets",
        "examples": "reviews, comparisons, how-tos",
        "goalTemplates": [
            "Publish 4 honest gadget {format} in 4 weeks",
            "Publish 3 how-to {format} solving one real problem each, in 4 weeks",
            "Publish 1 {one} a week comparing tools I actually use",
        ],
    },
    {
        "id": "study",
        "label": "Study and productivity",
        "examples": "study methods, note-taking, exam prep",
        "goalTemplates": [
            "Publish 4 study-method {format} in 4 weeks",
            "Publish 3 {format} on how I actually revise, in 4 weeks",
            "Publish 1 {one} a week from my own study routine for 4 weeks",
        ],
    },
    {
        "id": "travel",
        "label": "Travel",
        "examples": "itineraries, budgets, local tips",
        "goalTemplates": [
            "Publish 4 practical travel {format} in 4 weeks",
            "Publish 3 itinerary {format} for places I have been, in 4 weeks",
            "Publish 1 {one} a week from one trip for 4 weeks",
        ],
    },
    {
        "id": "fashion",
        "label": "Fashion and style",
        "examples": "outfits, styling, thrifting",
        "goalTemplates": [
            "Publish 4 styling {format} in 4 weeks",
            "Publish 3 {format} building outfits from what I own, in 4 weeks",
            "Publish 1 {one} a week on one styling idea for 4 weeks",
        ],
    },
    {
        "id": "art",
        "label": "Art and design",
        "examples": "process, tools, critique, tutorials",
        "goalTemplates": [
            "Publish 4 process {format} showing one piece each, in 4 weeks",
            "Publish 3 tutorial {format} teaching one technique each, in 4 weeks",
            "Publish 1 {one} a week from my own work for 4 weeks",
        ],
    },
    {
        "id": OTHER_THEME_ID,
        "label": "Something else",
        "examples": "tell us in your own words below",
        "goalTemplates": [
            "Publish 4 {format} in 4 weeks",
            "Publish 3 {format} answering a question I get asked, in 4 weeks",
            "Publish 1 {one} a week for 4 weeks",
        ],
    },
]

THEMES_BY_ID = {theme["id"]: theme for theme in THEMES}


def starter_goals(theme_id: str | None, platform: str) -> list[str]:
    """Three usable goals for a theme, with no model call.

    Every template is already shaped the way the goal validator wants — a
    number, a concrete output, a four-week window — so a creator who picks one
    passes validation rather than being told their own words are wrong.
    """
    theme = THEMES_BY_ID.get(theme_id or "", THEMES_BY_ID[OTHER_THEME_ID])
    fmt = PLATFORM_FORMAT.get(platform, DEFAULT_FORMAT)
    one = PLATFORM_FORMAT_ONE.get(platform, DEFAULT_FORMAT_ONE)
    return [template.format(format=fmt, one=one) for template in theme["goalTemplates"]]


def compose_niche(theme_id: str | None, detail: str) -> str:
    """The human-readable niche prompts and the UI already expect.

    A theme alone is a category; the optional detail is what makes it this
    creator's. Combining them here keeps one canonical string rather than
    scattering the join across prompts and screens.
    """
    theme = THEMES_BY_ID.get(theme_id or "")
    label = theme["label"] if theme else ""
    detail = (detail or "").strip()
    if theme and theme["id"] == OTHER_THEME_ID:
        return detail or label
    if label and detail:
        return f"{label} — {detail}"
    return detail or label


def catalogue() -> list[dict[str, Any]]:
    """The list onboarding and settings render, goals already rendered per platform.

    Sending the finished strings rather than templates means the client performs
    no substitution and makes no request: choosing a theme populates the goal
    options in the same tick.
    """
    return [
        {
            "id": theme["id"],
            "label": theme["label"],
            "examples": theme["examples"],
            "goals": {
                platform: [
                    t.format(format=fmt, one=PLATFORM_FORMAT_ONE[platform])
                    for t in theme["goalTemplates"]
                ]
                for platform, fmt in PLATFORM_FORMAT.items()
            },
        }
        for theme in THEMES
    ]
