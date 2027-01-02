---
title: "Qedran"
seotitle: "Qedran and formal verification"
description: "Designed for AI. Verified by mathematics. AnTT checks specific properties under stated assumptions. Full compiler correctness remains open."
short: "AnTT checks specific properties under stated assumptions. Full compiler correctness remains open."
slugid: "qedran"
weight: -1
date: "2026-12-31"
lastmod: "2027-01-02T12:18:00Z"
tech: ["Systems programming", "AnTT", "Lean 4"]
related: ["/articles/rattle-decode-into", "/articles/rattle-strict-lz4", "/articles/rattle-lz4-forwarding", "/articles/blood-lz4"]
---

Qedran is an independent systems programming language for AI agents derived from Rattle. The project has no official affiliation with Anthropic.

## From a contract to a proof {#contracts}

Which ports should receive an Ethernet frame? A test can check one switch configuration. A contract can require the bridge to send one copy to each eligible port for every configuration that meets its preconditions.

Anthropic developed [Rattle](https://github.com/anthropics/rattle), its compiler, standard library and the AnTT proof assistant. Gleb Orlioglo maintains [Qedran and its upstream history](https://qedran.dev/source/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/UPSTREAM.md). The fork preserves the original toolchain and adds recovery procedures, compatibility checks and experiments.

In AnTT, dependent types let a specification refer to values such as a buffer’s length. A caller must establish the `requires` clause. The `ensures` clause states what holds on return. The compiler generates proof obligations from its intermediate representation, and AnTT checks the proofs. Translation from source to that representation remains [part of the trusted base](https://qedran.dev/source/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/VERIFICATION.md).

## What the proofs cover {#verification}

Six implementation studies use the [preserved Anthropic compiler (control A)](https://qedran.dev/source/870cd5bbcc6445da06e9d449a4e2fb3d9618dbf6/docs/ECOSYSTEM.md). The Lean study compares two independent proofs. Each status applies to the linked property at the pinned revision. Counts refer to named entries in the proof records. A dash means the study has no published release.

{{< verification >}}

## Qedran NOS in the lab {#hop-nos}

[Qedran NOS](https://github.com/glebvmx/qedran-nos) runs in an isolated QEMU guest with two Ethernet ports. Its [packet worker](https://github.com/glebvmx/qedran-nos/blob/595056dac116afce12a01086a051eee498b93810/replay/engine/src/main.rt) parses Ethernet frames, handles ARP messages and looks up IP prefixes. Go manages the neighbor table and queues packets while an address is unresolved.

The [IPv4 lab results](https://github.com/glebvmx/qedran-nos/blob/595056dac116afce12a01086a051eee498b93810/lab/RESULTS.md) describe the integration tests. The library proofs cover individual operations. The driver, queue and complete forwarding path remain outside their scope.

The [ARP replay adapter](https://github.com/glebvmx/arp/blob/f00cf0a32f7324e5e030bff1f61a915fbd56cf78/CORE.md) compares recorded events offline. [BGP](https://github.com/glebvmx/bgp), [OSPF](https://github.com/glebvmx/ospf) and [BFD](https://github.com/glebvmx/bfd) are planned.

## Language guide and research {#reading}

Try the queue example in the [Qedran language guide](https://qedran.dev/guide). The [parallel MIR proposal](https://github.com/glebvmx/qedran/blob/main/ROADMAP.md#parallel-mir-generation) asks whether the compiler can generate its intermediate representation faster while producing exactly the same bytes. Single-threaded replay remains the reference.

- [How the language works](https://qedran.dev/articles/overview)
- [Language design and verification compared with Rust](https://qedran.dev/articles/language-design)
- [Checking program proofs with AnTT](https://qedran.dev/articles/antt)

The LZ4 studies below retain the name Rattle for the original language used in those experiments.
