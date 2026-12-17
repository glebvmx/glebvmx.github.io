---
topic: "ctx"
seotitle: "Engineering Context for AI Agents with CTX"
title: "Persistent Engineering Context for AI Agents with CTX"
description: "A fix can land while a release remains blocked. CTX ties the decision to a task revision and specific lines of code in Git."
slugid: "why-ctx"
date: "2026-10-08T09:00:00Z"
lastmod: "2026-12-17T10:35:00Z"
related: ["/projects/ctx","/articles/evaluating-llms"]
---

I use coding agents in separate sessions, and the worst handoff is not a missing summary — it is a summary that is confidently wrong. “Task complete” can hide a fix that has already landed while the release is still blocked. CTX grew out of that: I wanted the next agent to see which evidence a decision rested on, at which commit, and what still has to be true before work continues.

## A handoff with three different answers

In the CTX handoff example, a retry delay in the code has already been changed. Release still depends on a failover rehearsal. Documentation can proceed immediately. A summary such as “task complete” hides two distinct decisions about what can happen next.

The rehearsal is a synthetic example. [CTX](/projects/ctx/) grew out of a practical handoff problem. A new agent needs to inspect the basis of a decision even when the previous development session is unavailable.

## Two clocks in the same project

Source code and operational state advance independently. A commit describes the code that was reviewed. A task revision describes what someone knew when they decided whether to proceed. A later discussion can change the decision while the implementation stays exactly the same.

Neither extreme works: freezing everything at the start of a session would hide new blockers, while looking up everything against the latest branch would silently change the evidence for older decisions.

## Stable citations and versioned tasks {#design-decision-pin-the-evidence-version-the-work}

CTX imports a Git revision into a corpus. Each text span records its source path, line range and hash. PostgreSQL also holds task events and operational context revisions. The namespace resolves to an active corpus, but an agent can retain the concrete corpus ID for the duration of an investigation.

1. Agent A reads the active corpus and saves its ID alongside the task revision.
2. A new corpus passes verification and becomes active. Agent B begins work against it.
3. Agent A can still fetch the cited passage from the original corpus while it is retained. Before updating the task, it submits the version it read.

If B has changed the task, A needs to reread the state and reconcile the change. Repeating the write with a newer version without reviewing the intervening event would defeat the check.

## Reading a real citation

The Linux example asks which connections a network block device driver tries to notify on disconnect. In [the pinned driver source](https://github.com/gregkh/linux/blob/7fdb7c1824a1f9979d648d7ae28ac446bcee9c6e/drivers/block/nbd.c#L1333-L1346), line 1335 sets the command. The loop at line 1341 and the send call at line 1346 establish which connections the driver attempts to notify.

A search hit on the command name alone misses the loop. The full range establishes an attempted send. Successful delivery to every peer would require additional evidence.

## Costs and failure modes

Pinned corpora require storage and a retention policy. An exact citation can still describe obsolete behavior. A question about the current release requires a comparison with that release’s code. A matching hash establishes the identity of a passage. Its interpretation still needs review.

Rolling the active corpus pointer back undoes a bad promotion. Lost task history requires an isolated PostgreSQL restore. Before clients reconnect, the recovery checks cover access grants, a known citation and the associated task and context revisions.

## The next session {#what-i-want-from-the-next-session}

In the rehearsal example, documentation remains open for work. The release retains a specific condition for proceeding — the result of the failover rehearsal. The next agent can check that condition independently of any intervening code changes.

What I want from the next session is simple to state and hard to fake: the open work, the blocker and the evidence behind both, pinned to versions that do not move under its feet. A citation is only useful if someone can check it, and that is the part I trust more than any summary.

## References

- [Recorded handoff](https://glebvmx.github.io/ctx/) and [CTX architecture](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/architecture.md)
- [Linux replay procedure](https://github.com/glebvmx/ctx/blob/v0.2.1/examples/linux-stable/README.md)
- [Recovery checks](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/operations.md)
