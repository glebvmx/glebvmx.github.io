---
title: "HOP NOS"
heading: "HOP NOS — Network Operating System"
seotitle: "HOP NOS — Linux Network Operating System in Go"
description: "HOP NOS is a Linux network operating system with a Go userland. A trial boot keeps the previous kernel available if the replacement fails on the appliance."
slugid: "hop-nos"
date: "2026-12-16"
lastmod: "2026-12-16T19:44:18Z"
short: "A Linux network operating system with a Go userland. It manages routing policy and supports trial boots with a fallback image."
weight: 2
tech: ["Linux","Go","Netlink","QEMU"]
related: ["/articles/linux-network-os-go-userland","/articles/network-appliance-kernel-upgrades","/projects/clavirt"]
---

## Three kinds of change on one appliance {#design-goals}

An update can interrupt the very network path an operator needs to reach the router. The recovery procedure depends on which part of the system changed.

Replacing a kernel requires a reboot. The gateway service can restart independently. Routes change while the system is running. Going back to an earlier OS image leaves a separate question about which routing policy the gateway should restore.

## System architecture {#architecture}

{{< hop >}}

The first userspace process mounts filesystems, brings persistent storage online, serves the console and supervises the gateway. The appliance stores configuration and operation records outside the replaceable system images.

The gateway manages interfaces, addresses, policy routing and packet filters. It uses Netlink for a subset of these operations. Linux forwards packets. After a route change the gateway reads back the kernel tables and compares them with the intended result.

## Linux kernel engineering {#kernel}

The normal and recovery images each have a profile of required drivers, filesystems and kernel hardening options. The build pins the Linux source revision and checks the final Kconfig output against each profile.

During the transition to Linux 7.x, a network driver disappeared from the final configuration even though the input profile still enabled it. The driver had acquired a new dependency. The build caught the omission before the image reached the appliance. Both profiles needed the fix because recovery depends on the same adapter.

[How a kernel dependency changed the build](/articles/network-appliance-kernel-upgrades/)

## Go userland {#userland}

The Go init process and gateway service have separate builds. Tests can exercise service failures independently of a device reboot. For instance, a test can interrupt route installation after the gateway records its intent but before it commits the result.

Init distinguishes a process launch, a readiness signal and an exit with an error. Event history and metrics help diagnose a failed service. The [gateway implementation](/articles/linux-network-os-go-userland/) also has to distinguish a failed Netlink read from an empty routing table.

## Operator console {#cli}

The `show diag` command combines boot state and gateway readiness. Tab completes a command. A question mark lists valid continuations at the current privilege level. Ambiguous abbreviations require more input.

{{< capture "hop-console" >}}

The gateway itself reports `Gateway ready`. A request from a client tests whether packets actually traverse the appliance. For troubleshooting, `show boot` and `show services` separate boot state from individual process state.

In privileged mode, `show running-config` displays selected fields from the active configuration. Recovery also depends on persisted state and the operation journal.

{{< capture-note >}}

## Partial failures {#failures}

### A rule conflicts with another component {#a-policy-fails-validation}

The gateway reads existing rules and checks ownership before installing a policy. A conflict with another component’s rule stops the change. A retry requires resolving that conflict first.

### Only some routes changed

The gateway records a pending operation before the first write to the kernel. If a write fails, the record blocks competing policy changes. Before a retry, the operator checks ownership of the pending work, restores the committed baseline and compares it with the kernel tables.

### The gateway process exits

Init records the reason for the exit. As long as init is running, the console, event history and update state remain available for diagnosis. A client traffic test follows any service restart.

### A new image fails to boot

The next ordinary boot can return to the confirmed image. A hung appliance may still need a reset from the console. Recovery checks cover the running image, persistent storage and connectivity from a client.

### The kernel fails to initialize an adapter {#a-kernel-change-breaks-hardware-compatibility}

A driver can be present in the build and still fail on hardware. That failure stops promotion. The device returns to a tested version and the corrected image must pass the hardware exercise again.

### The management connection drops

A disconnect leaves the client uncertain about the outcome. The operation may still be running. After reconnecting, the operator checks service state and update records. An inconclusive result requires console access.

### Installed routes differ from the plan

An interface may have changed or another rule may have appeared between planning and installation. The gateway reports the discrepancy on readback. A matching policy version alone cannot authorize overwriting another writer’s route.

### Restoring routing policy {#restoring-the-last-working-configuration}

At boot the gateway restores the last committed routing generation. If the journal contains unfinished work, recovery checks that the pending change belongs to the recorded operation. A mismatch stops recovery until the operator reviews the journal and original inputs.

## From build to release {#reproducible-images}

The kernel, userland, gateway and boot images have independent versions. CI associates the artifacts by checksum. Repeat tests use the same files.

QEMU exercises installation, trial boot and fallback. Hardware tests cover the signed update, adapter initialization, address assignment, DNS, client traffic and data persistence across a reboot. A production rollout needs a separate maintenance window with console access.

## Hardware validation {#validation}

On 14 December 2026 the same Linux 7.3.8-hardened image booted twice on the test appliance. Leaving the first trial unconfirmed exercised the return path to Linux 6.12.121-hardened.

| Step | Active slot / confirmed slot | Result |
| --- | --- | --- |
| First trial | B / A | PASS |
| Fallback | A / A | PASS |
| Second trial with confirmation | B / B | PASS |

### How the bootloader selects an image {#boot-tests}

The `slot` field identifies the running image. The `confirmed` field identifies the last accepted image. While they differ, the next ordinary boot can return to the previous kernel. Once B is confirmed it becomes the new fallback.

{{< capture "hop-trial" >}}

{{< capture "hop-fallback" >}}

{{< capture "hop-confirmed" >}}

## Kernel qualification and project status {#status}

**Stability testing of Linux 7.3.8-hardened remains partial.** During a [longer run](/articles/network-appliance-kernel-upgrades/#what-one-successful-boot-misses), the gateway continued to report readiness while some management requests went unanswered. The run stopped there. The cause remains unknown.

Qualification requires a continuous 24-hour run that includes a scheduled routing data refresh. Production approval and deployment of Linux 7.3.8 remain unverified.

### Component versions as of 16 December 2026

- **Production appliance at rollout** — HOP NOS v0.1.6 with Linux 6.12.118-hardened.
- **Hardware test appliance** — Linux 6.12.121-hardened completed its own trial, fallback and confirmation sequence.
- **Init and gateway** — the verified build used Go 1.26.12.

HOP NOS runs on the author’s own hardware. The source is private. Trial changes with confirmation for the full configuration are planned.

## Engineering trade-offs {#tradeoffs}

Each additional adapter expands the hardware tests for both images. Removing utilities from the system shifts some diagnostic work into the HOP NOS console. That choice matters most when the network fails and the appliance can no longer fetch extra tools.
