---
topic: "hop-nos"
seotitle: "Building a Network Operating System Userland in Go"
title: "Building a Network Operating System Userland in Go"
description: "Replacing a Linux route can invalidate a pending deletion. The HOP NOS gateway reads kernel state through Netlink before committing a routing policy."
slugid: "linux-network-os-go-userland"
date: "2026-12-16T16:39:00Z"
lastmod: "2026-12-16T19:47:52Z"
related: ["/projects/hop-nos","/articles/network-appliance-kernel-upgrades","/articles/virtual-infrastructure-control-plane"]
---

## A console before the gateway starts {#what-has-to-work-first}

Suppose the gateway fails to start. The operator needs a console to find out whether persistent storage mounted. Putting the gateway in charge of the console would remove that diagnostic path at precisely the wrong time.

[HOP NOS](/projects/hop-nos/) separates machine startup from network recovery. A Go init program runs as PID 1, mounts filesystems, serves the console and supervises child processes. The gateway restores committed network state and reports readiness.

## What the console can tell an operator {#userland}

The [recorded session](/projects/hop-nos/#cli) shows `Gateway ready`. The service has reported readiness. Deciding whether an old route can be removed takes more detailed evidence about ownership and the entry the kernel currently holds.

The gateway implements some network operations directly in Go over Netlink. A successful read with no entries and a failed read can both leave the caller with an empty list. A failed read leaves the route state unknown. Treating that as permission to proceed would be unsafe.

## How cleanup can remove a new route {#why-i-read-routes-back}

The gateway computes the desired set, reads existing rules and checks ownership of the entries it needs to change. It records the operation before writing. New routes go in before obsolete ones come out.

A replacement under the same key can displace the previous route immediately. A deletion list prepared before the replacement still contains that key. Executing it blindly could delete the route the gateway just installed.

Before committing the next policy generation, the gateway reads the kernel tables again and compares them with the computed set. An acknowledgement for an individual write covers only that write.

## Interrupting a route write {#testing-recovery}

A test interrupts the policy change during a route write. Persistent storage holds the committed generation and a record of unfinished work. Recovery depends on how the two relate.

| Failure point | Expected behavior |
| --- | --- |
| Before the new generation commits | Boot can restore the committed baseline if the pending change belongs to this operation. |
| After commit, before cleanup | Recovery recognizes the completed step. A competing write waits for reconciliation to finish. |
| The record belongs to another operation | Recovery stops and preserves the other record. |

A separate test replaces the available input file between attempts. A retry must use the snapshot pinned to the initial request. Otherwise the same operation could install two different sets of routes.

## From fault injection to client traffic {#what-still-needs-hardware}

A test can interrupt a write at a precise point. QEMU adds a complete image boot and a persistence check across restarts. On hardware, a client request exercises the physical adapter. The appliance must carry that traffic again after a routing data refresh.

The three observations distinguish a failed process, an unexpected kernel table and a connectivity failure despite a matching configuration.
