---
title: "Engineering"
description: "Safe retries, recovery after partial failures and the assumptions behind proofs of network behavior in Rattler."
slugid: "engineering"
date: "2026-12-16"
lastmod: "2026-12-31T08:48:00Z"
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

## Assumptions behind a proof {#proof-scope}

In the [Rattler STP model](/projects/rattler/#rattler-stp), a spare link must bridge the two components left by a failed link. If both ends stay on the same side, the other component remains unreachable. Before applying the recovery result to an incident, check the topology, port roles and event timing.
