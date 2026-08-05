# AI security boundaries

Creator Compass treats every profile value, note, draft, transcript, and uploaded
media item as untrusted data.

## Applied controls

- All user-authored text has explicit length limits at the Pydantic API boundary.
- Media data has a bounded request size.
- High-confidence instruction overrides, role injection, and requests for hidden
  prompts or credentials are rejected before an AI request.
- Unicode is normalized for detection so visually disguised control phrases do
  not trivially bypass checks.
- Every Google model request includes a system instruction that identifies
  embedded text and media as data, forbids role changes and secret disclosure,
  and restricts the model to the requested feature.
- No model call is configured with tools, browsing, code execution, filesystem
  access, or application mutations.
- Candidate count and output tokens are bounded.
- Feature outputs are validated against dedicated Pydantic models before they
  are persisted or returned.
- The application—not the model—owns IDs, authorization, task state,
  dependencies, rewards, and database mutations.
- Invalid provider output returns a controlled error and is never interpreted as
  executable instructions.

## Intentional limitations

Prompt injection cannot be eliminated by keyword filtering. The deterministic
filter only blocks high-confidence patterns to avoid rejecting normal creator
content. System instructions and the absence of tools contain attacks embedded
in images, audio, or less obvious prose. If models later receive tools or access
to external private data, each tool must add explicit authorization,
allowlisting, argument validation, and human confirmation appropriate to its
impact.
