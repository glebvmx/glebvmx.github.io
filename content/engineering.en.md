---
title: "Engineering"
description: "Before automating an operation, I write down its preconditions, the evidence of success and the way back. These are my engineering notes on applying that rule."
slugid: "engineering"
date: "2026-12-16"
lastmod: "2026-12-16"
related: ["/articles/why-ctx","/articles/evaluating-llms"]
---

## Make the safe path the default

Start a recovery tool in inspection mode. Show which namespace and revision it resolved. Require an explicit action to change the active revision. If two operators read the same state, a stale write should fail visibly.

## Design for a partial failure

A healthy HTTP process can still be serving an unexpected dataset. Separate liveness from readiness and test a known read. In [CTX](/projects/ctx/), I can check a citation against the selected Git revision and inspect the task that depends on it.

## Decide when traffic can return

1. Restore into isolation and confirm the schema and intended permissions.
2. Read a known record and compare its revision with the expected recovery point.
3. Check a dependent operation. Keep traffic closed until the evidence agrees.

A rehearsal should record the exact checks and the point at which it is safe to stop or retry.

## Keep automated reviews reproducible

For AI-assisted development, capture the task definition, tool versions and observable outputs. A model response can change on a second attempt. A stored manifest lets another engineer inspect the first one. [LLM Bench](/projects/llm-bench/) separates tool output from the judgment of a second model.
