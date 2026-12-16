---
title: "CTX"
description: "CTX is engineering context infrastructure for AI agents. It stores tasks, decisions and evidence in PostgreSQL and ties citations to a specific Git commit."
slugid: "ctx"
date: "2026-12-16"
lastmod: "2026-12-16T19:49:49Z"
short: "An engineering context platform for AI agents. Tasks and decisions retain links to evidence at specific Git commits."
weight: 3
tech: ["PostgreSQL","Python","FastAPI","Git"]
related: ["/articles/why-ctx"]
---

## Why CTX exists

CTX grew out of the need to continue engineering work across independent agents and development sessions. A new session needs the results of earlier investigations, the decisions still in force and the conditions blocking a release.

## The engineering problem

A passing implementation check can coexist with an unresolved operational dependency. In the public demonstration, a retry change is present, a failover rehearsal still blocks release, and documentation can proceed. A useful handoff preserves all three facts.

## Architecture

A Python service exposes a FastAPI interface to agents, the CLI and a read-only dashboard. PostgreSQL holds the imported text, task events and revisions of operational context. A namespace groups those records and the searchable corpora. Access checks also consider the operation and, for operational context, the environment.

## How it works

1. CTX imports files from a pinned Git commit. Each passage carries a path, line range and content hash.
2. A verified corpus becomes active in one transaction. Each session resolves the namespace to a specific corpus ID.
3. PostgreSQL ranks full-text matches and supports exact path and symbol lookups. An agent can retrieve the passage by ID to verify a citation.

## Agent integration

A second agent reads the task history, checks dependencies and attaches evidence to a revision. Updates carry an expected version to detect concurrent edits. An external model can use retrieved passages for retrieval-augmented generation (RAG). In v0.2.1, embeddings, semantic ranking and model inference run outside CTX.

## Reliability and recovery

The previous corpus pointer supports rollback. Recovering lost task history requires an isolated PostgreSQL restore, verification of access grants and a comparison of the active corpus, a known citation and the associated task and context revisions.

## Quality and evaluation

The release workflow verifies the published tag against its expected SHA, builds a wheel and tests it against disposable PostgreSQL. The [quality dashboard](https://glebvmx.github.io/ctx/quality/) connects sanitized results to individual runs and attempts. The [Linux replay](https://github.com/glebvmx/ctx/blob/v0.2.1/examples/linux-stable/README.md) checks recorded evidence without generating another answer.

## Documentation

- [Architecture](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/architecture.md) and [PostgreSQL indexes](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/postgresql.md)
- [Recovery guide](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/operations.md) and [test methodology](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/test-methodology.md)
- [Recorded handoff](https://glebvmx.github.io/ctx/) and [release pipeline](https://github.com/glebvmx/ctx/blob/v0.2.1/docs/ci.md)

## Source code

[GitHub repository](https://github.com/glebvmx/ctx) · [Tagged releases](https://github.com/glebvmx/ctx/releases) · [Apache 2.0](https://github.com/glebvmx/ctx/blob/main/LICENSE)
