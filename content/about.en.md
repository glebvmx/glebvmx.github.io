---
title: "About the author"
description: "I’m Gleb Orlioglo, a Senior SRE, Platform Engineer and maintainer of Qedran. My work focuses on Linux, virtualization and networking."
slugid: "about"
date: "2026-12-16"
lastmod: "2026-12-31T08:48:00Z"
---

## Engineering practice {#how-to-read-the-projects}

I develop [CLAVIRT](/projects/clavirt/), a virtualization management platform, and [HOP NOS](/projects/hop-nos/), a Linux-based network operating system.

Both projects raise a question I often face in operations. If a change stops halfway through, how do you know whether it’s safe to continue?

In CLAVIRT, the question comes up when a virtual machine moves between hosts. The [source code](https://github.com/glebvmx/clavirt) and [read-only demo](/projects/clavirt/#developer-alpha) are public. In HOP NOS, it comes up when a device boots a new kernel. Until the new image is explicitly confirmed, the next normal boot returns to the last confirmed image.

## Independent research lab {#research}

My main research project is [Qedran](/projects/rattler/), an independent language derived from Anthropic’s Rattle. A switch makes the problem concrete. How can a proof show that only eligible ports receive a frame? For [IPv4 policies](/projects/rattler/#rattle-acl-engine), a counterexample can show exactly which packet a new rule would let through.

The LZ4 experiments started with two questions. Why did a decoder slow down when [copying from just 56 bytes back](/articles/blood-lz4/)? How can it [reuse an output buffer](/articles/rattle-decode-into/) and still return the same bytes?

## Open source {#public-sources}

I built [CTX](/projects/ctx/) to preserve engineering decisions across independent agent sessions. [LLM Bench](/projects/llm-bench/) evaluates how models handle infrastructure tasks. The [project directory](/projects/) links to the repositories, measurements and forks.
