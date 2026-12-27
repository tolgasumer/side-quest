# AGENTS.md

## Plain language

Write all player-facing copy in plain, friendly English that anyone can follow, including people reading it as a second language. Prefer simple, common words over fancy words or jargon. Keep the tone warm, clear and direct.

This applies to UI copy, cards, docs, READMEs, notes and release text. Internal code names are exempt.

When copy changes, keep tests, templates and docs in sync.

## Unfinished project - no backwards compatibility

This project is unfinished and has no users yet. Do not add backwards
compatibility, legacy input paths, old-save migrations, dual protocol shapes or
"just in case" fallbacks. When a format, field, code or protocol changes, change
it cleanly and update tests and docs instead of preserving the old one. Existing
downstream copies, saved games and shared links do not need to keep working until
we explicitly say the project has users.
