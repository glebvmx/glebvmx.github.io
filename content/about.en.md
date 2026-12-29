---
title: "About the author"
description: "I'm Gleb Orlioglo, a Senior SRE and Platform Engineer. I work on infrastructure, operating systems, networking, virtualization and systems programming."
slugid: "about"
date: "2026-12-16"
lastmod: "2026-12-29T15:48:00Z"
---

## Engineering practice {#how-to-read-the-projects}

I develop [CLAVIRT](/projects/clavirt/), a virtualization management platform, and [HOP NOS](/projects/hop-nos/), a Linux-based network operating system.

Both projects raise a question I often face in operations. If a change stops halfway through, how do you know whether it’s safe to continue?

In CLAVIRT, the question comes up when a virtual machine moves between hosts. The [source code](https://github.com/glebvmx/clavirt) and [read-only demo](https://github.com/glebvmx/clavirt#try-the-project) are public. In HOP NOS, it comes up when a device boots a new kernel. The system keeps the last confirmed image available until the new one has proved it can boot.

## Independent research lab {#research}

I explore programming languages, performance optimization and formal verification. One experiment began with a puzzle. Why did an LZ4 decoder slow down when it had to [copy data from just 56 bytes back](/articles/blood-lz4/)? Another looked at [reusing the same output buffer](/articles/rattle-decode-into/) without changing the decoded bytes.

For network policy changes, I work on the [Rattle ACL Engine](https://github.com/glebvmx/rattle-acl-engine). A concrete packet that would get through a rule is often the clearest explanation of a failed check.

## Open source {#public-sources}

I built [CTX](/projects/ctx/) to preserve engineering decisions across independent agent sessions. [LLM Bench](/projects/llm-bench/) evaluates how models handle infrastructure tasks. The [project directory](/projects/) links to the repositories, measurements and forks.
