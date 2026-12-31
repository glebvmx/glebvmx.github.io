---
title: "Rattler Lang"
seotitle: "Rattler Lang and formal verification"
description: "Rattler is an independent fork of Rattle. Its projects use AnTT to verify packet processing and LZ4 decoding. The networking libraries are intended for Rattler NOS."
short: "Systems programming, packet processing proofs in AnTT and plans for Rattler NOS."
slugid: "rattler"
weight: -1
date: "2026-12-31"
lastmod: "2026-12-31T18:03:27Z"
tech: ["Systems programming", "AnTT", "Lean 4"]
related: ["/articles/rattle-decode-into", "/articles/rattle-strict-lz4", "/articles/rattle-lz4-forwarding", "/articles/blood-lz4"]
---

## From a contract to a proof {#contracts}

Which ports should receive an Ethernet frame? A test can check one switch configuration. A contract can require the bridge to send one copy to each eligible port for every configuration that meets its preconditions.

Anthropic developed [Rattle](https://github.com/anthropics/rattle), its compiler, standard library and the AnTT proof assistant. Gleb Orlioglo maintains [the Rattler fork](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/UPSTREAM.md). The fork preserves the original toolchain and adds recovery procedures, compatibility checks and experiments.

In AnTT, dependent types let a specification refer to values such as a buffer’s length. A caller must establish the `requires` clause. The `ensures` clause states what holds on return. The compiler generates proof obligations from its intermediate representation, and AnTT checks the proofs. Translation from source to that representation remains [part of the trusted base](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/VERIFICATION.md).

## Built with Rattler — Formal Verification {#verification}

Six implementation studies use the [preserved Anthropic compiler (control A)](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/docs/ECOSYSTEM.md#built-with-rattler). The Lean study compares two independent proofs. Each status applies to the linked property at the pinned revision. Counts refer to named entries in the proof records. A dash means the study has no published release.

{{< verification >}}

## Rattler NOS integration plan {#hop-nos}

**Experimental.** The [ARP replay adapter](https://github.com/glebvmx/rattler-arp/blob/f00cf0a32f7324e5e030bff1f61a915fbd56cf78/CORE.md) reads recorded events and compares proposed actions with a reference. It sends no frames and leaves the neighbor table untouched.

The first planned test for Rattler NOS is to replay the same events on an isolated test system and compare address resolution decisions. Live router integration remains untested.

## On the language site {#reading}

- [What is Rattler Lang?](https://glebvmx.github.io/rattler/articles/what-is-rattler-lang/)
- [Rattler, Rattle and Rust — Language Design and Verification](https://glebvmx.github.io/rattler/articles/rattler-rattle-rust/)
- [How Rattler Verifies Programs with AnTT](https://glebvmx.github.io/rattler/articles/rattler-antt/)

The LZ4 studies below retain the name Rattle for the original language used in those experiments.
