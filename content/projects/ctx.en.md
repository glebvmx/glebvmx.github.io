---
title: "CTX"
description: "CTX is engineering context infrastructure for AI agents. It stores tasks, decisions and evidence in PostgreSQL and ties citations to a specific Git commit."
slugid: "ctx"
date: "2026-12-16"
lastmod: "2026-12-16"
short: "Persistent engineering context for AI agents. Hand off tasks, decisions and evidence tied to exact Git commits."
weight: 1
tech: ["PostgreSQL","Python","FastAPI","Git"]
related: ["/articles/why-ctx"]
---

## Why CTX exists

I built CTX to keep engineering work moving between independent agents and development sessions. I needed a new session to recover what had already been investigated, which decisions were current and what still blocked a release.

## The engineering problem

A passing implementation check can coexist with an unresolved operational dependency. In the public demonstration, a retry change is present, a failover rehearsal still blocks release, and documentation can proceed. A useful handoff preserves all three facts.

## Architecture

A Python service exposes a FastAPI interface to agents, the CLI and a read-only dashboard. PostgreSQL holds the imported text, task events and revisions of operational context. A namespace groups those records and the searchable corpora. Access checks also consider the operation and, for operational context, the environment.

## How it works

1. Import files from a pinned Git commit. Each passage carries a path, line range and content hash.
2. Verify a candidate corpus and promote it transactionally. Resolve the namespace to a concrete corpus ID for the session.
3. Search with PostgreSQL full-text ranking or exact path and symbol matches. Fetch a passage by ID to verify the citation.

## Agent integration

A second agent reads the task history, checks dependencies and attaches evidence to a revision. Updates carry an expected version to detect concurrent edits. An external model can use retrieved passages for retrieval-augmented generation (RAG). In v0.2.1, embeddings, semantic ranking and model inference run outside CTX.

## Reliability and recovery

The previous corpus pointer supports rollback. Database loss needs a different procedure. Restore PostgreSQL in isolation, reconnect with the intended grants, and compare the active corpus, a known citation and the associated task and context revisions.

## Quality and evaluation

The release workflow verifies the published tag against its expected SHA, builds a wheel and tests it against disposable PostgreSQL. The [quality dashboard](https://glebvmx.github.io/ctx/quality/) connects sanitized results to individual runs and attempts. The [Linux replay](https://github.com/glebvmx/ctx/blob/v0.2.1/examples/linux-stable/README.md) checks recorded evidence without generating another answer.

## Documentation

- [Architecture](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/architecture.md) and [PostgreSQL indexes](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/postgresql.md)
- [Recovery guide](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/operations.md) and [test methodology](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/test-methodology.md)
- [Recorded handoff](https://glebvmx.github.io/ctx/) and [release pipeline](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/ci.md)

## Source code

[GitHub repository](https://github.com/glebvmx/ctx) · [Tagged releases](https://github.com/glebvmx/ctx/releases) · [Apache 2.0](https://github.com/glebvmx/ctx/blob/main/LICENSE)
