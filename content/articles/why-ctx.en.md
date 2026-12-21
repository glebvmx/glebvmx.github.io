---
topic: "ctx"
seotitle: "Engineering Context for AI Agents with CTX"
title: "Engineering context and search across Git revisions in CTX"
description: "Search at a pinned Git commit, versioned task records and conflict handling when a new session resumes work."
slugid: "why-ctx"
date: "2026-10-08T09:00:00Z"
lastmod: "2026-12-21T15:02:00Z"
related: ["/projects/ctx","/articles/evaluating-llms"]
---

CTX stores tasks and decision records in PostgreSQL. A client resuming a session reads the current task version and verifies each source reference against a pinned Git revision.

## Release dependencies {#a-handoff-with-three-different-answers}

In the [CTX example](/projects/ctx/), the retry delay change is present in the code. Release depends on a failover rehearsal. Documentation can proceed independently of the rehearsal.

## Task versions and Git revisions {#two-clocks-in-the-same-project}

A commit identifies the reviewed code. Task transitions advance a separate task version. Operational context has its own sequence of revisions for each environment.

## Indexing and corpus activation {#design-decision-pin-the-evidence-version-the-work}

CTX imports a Git revision into a corpus. Each text span records its source path, line range and hash. PostgreSQL also holds task events and operational context revisions. The namespace resolves to an active corpus, but an agent can retain the concrete corpus ID for the duration of an investigation.

1. Agent A reads the active corpus and saves its ID alongside the task revision.
2. A new corpus passes verification and becomes active. Agent B begins work against it.
3. Agent A can still fetch the cited passage from the original corpus while it is retained. Before updating the task, it submits the version it read.

If B has changed the task, A needs to reread the state and reconcile the change. Repeating the write with a newer version without reviewing the intervening event would defeat the check.

{{< flow "Corpus lifecycle" "Git · selected commit" "Import and citation checks" "Activate corpus" "Activation switches the default corpus. Previous citations remain available while their source corpus is retained." >}}

## Citation verification {#reading-a-real-citation}

The Linux example asks which connections a network block device driver tries to notify on disconnect. In [the pinned driver source](https://github.com/gregkh/linux/blob/7fdb7c1824a1f9979d648d7ae28ac446bcee9c6e/drivers/block/nbd.c#L1333-L1346), line 1335 sets the command. The loop at line 1341 and the send call at line 1346 establish which connections the driver attempts to notify.

A search hit on the command name alone misses the loop. The full range establishes an attempted send. Successful delivery to every peer would require additional evidence.

## Retention and recovery {#costs-and-failure-modes}

Pinned corpora require storage and a retention policy. An exact citation can still describe obsolete behavior. A question about the current release requires a comparison with that release’s code. A matching hash establishes the identity of a passage. Its interpretation still needs review.

Rolling the active corpus pointer back undoes a bad promotion. Lost task history requires an isolated PostgreSQL restore. Before clients reconnect, the recovery checks cover access grants, a known citation and the associated task and context revisions.

## Task handoff {#what-i-want-from-the-next-session}

Before a write, the client reads the task and its dependencies. A version conflict requires a review of intervening events. If a response is lost, the client checks the original request before attempting another write.

{{< flow "Task handoff" "Task state and version" "Check evidence and dependencies" "Write with expected version" "A stale version causes a conflict. The client must read the current state again." >}}

## References {#references}

- [Recorded handoff](https://glebvmx.github.io/ctx/) and [CTX architecture](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/architecture.md)
- [Linux replay procedure](https://github.com/glebvmx/ctx/blob/v0.2.1/examples/linux-stable/README.md)
- [Recovery checks](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/operations.md)
