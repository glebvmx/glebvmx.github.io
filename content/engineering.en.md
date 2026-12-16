---
title: "Engineering"
description: "Conditions for safe retries, recovering from partial failures and reproducing a review across infrastructure projects."
slugid: "engineering"
date: "2026-12-16"
lastmod: "2026-12-16T19:49:49Z"
related: ["/articles/why-ctx","/articles/evaluating-llms"]
---

## Safe defaults {#make-the-safe-path-the-default}

In inspection mode a recovery tool shows the selected namespace and data revision. Changing the active revision requires a separate action. If a second operator has already changed the state, a stale write should return an explicit conflict.

## Partial failures {#design-for-a-partial-failure}

A responsive HTTP service can still read the wrong dataset. A known read in [CTX](/projects/ctx/) connects a citation to the expected Git revision and the task that depends on it. This catches a mistaken switch even when the process is healthy.

## When traffic can return {#decide-when-traffic-can-return}

1. The schema and access grants match expectations in an isolated restore.
2. A known record belongs to the selected recovery point.
3. A dependent operation produces the expected result.

Traffic can return once all three conditions hold. A rehearsal should also establish how far recovery can proceed while still allowing a safe interruption and retry.

## Reproducible reviews {#keep-automated-reviews-reproducible}

Generating a fresh model answer changes the subject of the test. Keeping the original response alongside the task and tool versions allows another engineer to reproduce the review. [LLM Bench](/projects/llm-bench/) reports validator output separately from a second model’s assessment.
