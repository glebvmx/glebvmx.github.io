---
title: "Qedran"
seotitle: "Qedran and formal verification"
description: "Designed for AI. Verified by mathematics. AnTT checks specific properties under stated assumptions. Full compiler correctness remains open."
short: "AnTT checks specific properties under stated assumptions. Full compiler correctness remains open."
slugid: "rattler"
weight: -1
date: "2026-12-31"
lastmod: "2027-01-02T09:45:00Z"
tech: ["Systems programming", "AnTT", "Lean 4"]
related: ["/articles/rattle-decode-into", "/articles/rattle-strict-lz4", "/articles/rattle-lz4-forwarding", "/articles/blood-lz4"]
---

Qedran is an independent systems programming language for AI agents derived from Rattle. The project has no official affiliation with Anthropic. Earlier research retains the name Rattler Lang.

## From a contract to a proof {#contracts}

Which ports should receive an Ethernet frame? A test can check one switch configuration. A contract can require the bridge to send one copy to each eligible port for every configuration that meets its preconditions.

Anthropic developed [Rattle](https://github.com/anthropics/rattle), its compiler, standard library and the AnTT proof assistant. Gleb Orlioglo maintains [Qedran and its upstream history](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/UPSTREAM.md). The fork preserves the original toolchain and adds recovery procedures, compatibility checks and experiments.

In AnTT, dependent types let a specification refer to values such as a buffer’s length. A caller must establish the `requires` clause. The `ensures` clause states what holds on return. The compiler generates proof obligations from its intermediate representation, and AnTT checks the proofs. Translation from source to that representation remains [part of the trusted base](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/VERIFICATION.md).

## What the proofs cover {#verification}

Six implementation studies use the [preserved Anthropic compiler (control A)](https://github.com/glebvmx/rattler/blob/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/docs/ECOSYSTEM.md#built-with-rattler). The Lean study compares two independent proofs. Each status applies to the linked property at the pinned revision. Counts refer to named entries in the proof records. A dash means the study has no published release.

{{< verification >}}

## Qedran NOS integration plan {#hop-nos}

[Qedran NOS](https://github.com/glebvmx/qedran-nos) is an experimental two-port router. The [BGP](https://github.com/glebvmx/bgp), [OSPF](https://github.com/glebvmx/ospf) and [BFD](https://github.com/glebvmx/bfd) projects describe planned protocol support. The proofs above cover specific library operations only.

**Experimental.** The [ARP replay adapter](https://github.com/glebvmx/arp/blob/f00cf0a32f7324e5e030bff1f61a915fbd56cf78/CORE.md) reads recorded events and compares proposed actions with a reference. It sends no frames and leaves the neighbor table untouched.

The first planned test for Qedran NOS is to replay the same events on an isolated test system and compare address resolution decisions. Live router integration remains untested.

## Earlier language articles {#reading}

- [What is Rattler Lang?](https://glebvmx.github.io/rattler/articles/what-is-rattler-lang/)
- [Rattler, Rattle and Rust — Language Design and Verification](https://glebvmx.github.io/rattler/articles/rattler-rattle-rust/)
- [How Rattler Verifies Programs with AnTT](https://glebvmx.github.io/rattler/articles/rattler-antt/)

The LZ4 studies below retain the name Rattle for the original language used in those experiments.
