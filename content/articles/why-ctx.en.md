---
seotitle: "Why I Built CTX for AI Agents"
title: "Why I Built CTX: Persistent Engineering Context for AI Agents"
description: "A release can still be blocked after the code is fixed. How a fresh agent can recover the decision, check its source and pick up the right task."
slugid: "why-ctx"
date: "2026-12-16"
lastmod: "2026-12-16"
related: ["/projects/ctx","/articles/evaluating-llms"]
---

## A handoff with three different answers

Is the retry delay implemented? Can we release? Can someone start the documentation? In the public CTX handoff example the answers are yes, no and yes. The release still depends on a failover rehearsal. A summary such as “retry work complete” loses the distinction that matters to the next engineer.

I built CTX because independent development sessions kept needing the same context. I wanted a new agent to inspect the basis of a decision without having to reconstruct an earlier conversation. The rehearsal scenario is a synthetic example of that problem.

## Two clocks in the same project

Source code and operational state advance independently. A commit describes the code that was reviewed. A task revision describes what someone knew when they decided whether to proceed. A later discussion can change the decision while the implementation stays exactly the same.

That distinction imposes a constraint. Freezing everything at the start of a session would hide new blockers. Looking up everything against the latest branch would silently change the evidence for older decisions.

## Design decision: pin the evidence, version the work

CTX imports a Git revision into a corpus. Each text span records its source path, line range and hash. PostgreSQL also holds task events and operational context revisions. The namespace resolves to an active corpus, but an agent can retain the concrete corpus ID for the duration of an investigation.

Consider this sequence.

1. Agent A reads the active corpus and saves its ID alongside the task revision.
2. A new corpus passes verification and becomes active. Agent B begins work against it.
3. Agent A can still fetch the cited passage from the original corpus while it is retained. Before updating the task, it submits the version it read.

If B has changed the task, A needs to reread the state and reconcile the change. Repeating the write with a newer version without reviewing the intervening event would defeat the check.

## Reading a real citation

The Linux example asks whether a disconnect reaches every configured network block device connection. Open [the pinned driver source](https://github.com/gregkh/linux/blob/7fdb7c1824a1f9979d648d7ae28ac446bcee9c6e/drivers/block/nbd.c#L1333-L1346). The command assignment at line 1335 tells you what will be sent. The iteration at 1341 and send call at 1346 explain which connections the code attempts to notify.

This is why I want a range of lines. A search hit on the command name alone misses the loop. Even the whole range establishes an attempt to send, not successful delivery to every peer. The recorded example lets you compare the retrieved passages with Git before deciding how much of the answer they support.

## Costs and failure modes

Pinned corpora need storage and a retention policy. A stable citation can also point to obsolete behavior. When the question is about the current release, resolve that release separately and compare the relevant code. A matching hash establishes the identity of the passage. It cannot establish the quality of an interpretation.

A rollback of the active corpus fixes a bad promotion. It cannot recover missing task history. For that, restore PostgreSQL in isolation, confirm the intended grants, read a known citation and compare task and context revisions before bringing clients back.

## What I want from the next session

A useful handoff ends with a decision someone else can challenge. In the rehearsal example I would leave the release blocked, identify the missing evidence and let the documentation task proceed. The next agent has a specific condition to check when the rehearsal finishes.

## References

- [Recorded handoff](https://glebvmx.github.io/ctx/) and [CTX architecture](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/architecture.md)
- [Linux replay procedure](https://github.com/glebvmx/ctx/blob/v0.2.1/examples/linux-stable/README.md)
- [Recovery checks](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/operations.md)
