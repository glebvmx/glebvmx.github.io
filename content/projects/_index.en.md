---
title: "Projects"
description: "Infrastructure, network operating systems, systems programming and formal verification. Source code, experiments, benchmarks and independent forks."
slugid: "_index"
date: "2026-12-16"
lastmod: "2026-12-29T15:48:00Z"
---

## Systems programming {#systems}

**[blood-lz4](https://github.com/glebvmx/blood-lz4)** decodes LZ4 blocks. The [benchmark matrix](https://github.com/glebvmx/blood-lz4/blob/main/results/v0.1.2/matrix/summary.md) compares implementations on the same inputs. [Why a 56-byte gap mattered](/articles/blood-lz4/).

**[rattle-rnd](https://github.com/glebvmx/rattle-rnd)** reuses an output buffer across blocks. [AnTT proofs](https://github.com/glebvmx/rattle-rnd/blob/main/docs/VERIFICATION.md) cover output equivalence. [Reproduce the measurements](https://github.com/glebvmx/rattle-rnd/blob/main/docs/BENCHMARKS.md) or [step through the decoder](/articles/rattle-strict-lz4/).

On a 1 MiB block of repeated log lines, version 0.1.6 cut decoding time from 156 to 16 microseconds. [What the CPU counters revealed](/articles/rattle-lz4-forwarding/).

## Formal verification {#verification}

**[rattle-acl-engine](https://github.com/glebvmx/rattle-acl-engine)** compares IPv4 access policies. When a rule violates a constraint, a packet illustrates the difference. [Proofs and counterexamples](https://github.com/glebvmx/rattle-acl-engine/blob/main/docs/verification.md) · [Scaling experiments](https://github.com/glebvmx/rattle-acl-engine/blob/main/docs/scaling.md)

## Backup & recovery {#backup}

**[gitlab-restic-drive](https://github.com/glebvmx/gitlab-restic-drive)** stores encrypted GitLab backups in Google Drive with Restic and verifies their contents during transfer.

## Forks {#forks}

**[Rattle](https://github.com/glebvmx/rattle)** is an independently maintained fork of [anthropics/rattle](https://github.com/anthropics/rattle) for programming language research.

**[ARTEX](https://github.com/glebvmx/artex)** is a security research fork of [BaaRai/ARTEX](https://github.com/BaaRai/ARTEX), the community continuation of `Autumn-27/ARTEX`.
