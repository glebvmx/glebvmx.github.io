---
topic: "hop-nos"
seotitle: "A Linux Network OS with Go and Buildroot"
title: "Building a Linux-based Network Operating System with Go and Buildroot"
description: "How I split boot and network management between Go and a Buildroot userland, then test what happens when a route change stops halfway through."
slugid: "linux-network-os-go-buildroot"
date: "2026-12-16T16:39:00Z"
lastmod: "2026-12-16T16:39:00Z"
related: ["/projects/hop-nos","/articles/network-appliance-kernel-upgrades","/articles/virtual-infrastructure-control-plane"]
---

## What has to work first?

When I assemble a [HOP NOS](/projects/hop-nos/) image, I imagine stopping boot just before the gateway starts. I already need a console and a way to find out whether persistent storage mounted. If diagnostics depend on a healthy gateway, I lose them just when I need them.

I split machine startup from network configuration. My Go init program runs as PID 1. It mounts filesystems, serves the console and supervises child processes. The gateway has a separate job. It restores committed network state and reports readiness.

## What I kept in Buildroot

An operator still needs a shell, system libraries and diagnostic tools. I pin Buildroot and its inputs, build that environment and include it alongside my own programs. This image uses Bash and musl. My init program retains control of the boot sequence.

I draw the boundary by asking who consumes the output. For a utility an operator uses during an occasional investigation, the cost of a replacement may outweigh the benefit. When a program repeatedly parses text to decide whether to remove a route, I care about the exact fields returned and the distinction between an empty result and a failed read. I use Netlink directly from Go for some of those operations.

Taking that path makes me responsible for decoding kernel messages, handling errors and checking behavior across kernel releases. I move one operation at a time and keep an independent way to verify its effect.

## Why I read routes back

Consider a policy change that replaces some routes and retires others. The gateway computes the desired set, reads existing rules and checks that it owns the entries it needs to change.

It records the operation before applying changes. It installs new routes before removing stale ones. Replacing an entry with the same key can displace the old route immediately. Blindly executing a deletion list prepared before the replacement could remove the result of the operation itself.

The final check compares routes read from the kernel with the computed set. Only after that check can the gateway record the new generation as active.

## Testing recovery

In a test I interrupt a policy change during a route write. Persistent storage holds the committed generation and a record of unfinished work. I exercise three cases.

| Failure point | What I check |
| --- | --- |
| Before the new generation commits | Boot can restore the committed baseline if the pending work belongs to this change |
| After commit, while the record still exists | Recovery recognizes a completed step. A competing write stays blocked until recovery finishes |
| The pending operation belongs to another change | Recovery stops and leaves the other record intact |

A separate test replaces the available data file between attempts. A retry must use the snapshot pinned to the original operation. Otherwise the retry could install a different set of routes while appearing to finish the same change.

## What still needs hardware

A test lets me stop a write at a precise point. QEMU lets me check that the assembled image boots and preserves state across reboots. On a physical appliance I add a client traffic check and repeat it after refreshing routing data.

I keep three questions separate during an investigation. Is the process running? Do the installed routes match the plan? Does the client receive a reply? Each answer comes from a different observation. I need all three before I can close the investigation.
