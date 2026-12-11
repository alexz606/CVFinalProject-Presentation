# Feedback, errors and the state table

> **Source (official):** Apple Human Interface Guidelines: https://developer.apple.com/design/human-interface-guidelines/feedback
> **Read from (the JSON the HIG pages render from):** https://developer.apple.com/tutorials/data/design/human-interface-guidelines/feedback.json
> **Retrieved:** 2026-12-11. Quotes are verbatim; *For the restorer (ours)* marks how we apply them. Those parts are verified by the examples in `../examples/`.

## Verbatim
- "Feedback helps people know what's happening, discover what they can do next, understand the results of actions, and avoid mistakes."
- Feedback communicates "The current status of something", "The success or failure of an important task or action", "A warning about an action that can have negative consequences", "An opportunity to correct a mistake or problematic situation".
- "The most effective feedback tends to match the significance of the information to the way it's delivered. For example, it often works well to display status information in a passive way so that people can view it when they need it. In contrast, a warning about possible data loss needs to interrupt people so they have a chance to avoid the problem."

## For the restorer (ours): every screen gets a state table
A state table lists **every** state of a screen with its trigger, what the user sees, what they can do, and the exit. The QA engineer turns each row into a test. See `../examples/01-state-table/` for the editor's full table, with a validator that fails if a state has no exit or no user action.
