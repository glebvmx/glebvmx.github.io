---
title: "HOP NOS"
heading: "HOP NOS — Network Operating System"
seotitle: "HOP NOS — Linux Network Operating System in Go"
description: "I built HOP NOS, a Linux network operating system with my own Go userland. See the operator CLI and the hardware fallback test from Linux 7.3.8 to 6.12.121."
slugid: "hop-nos"
date: "2026-12-16"
lastmod: "2026-12-16T17:27:40Z"
short: "I built a Linux network operating system with a Go userland. I manage routing policy, build the kernel and test image recovery on physical hardware."
weight: 2
tech: ["Linux","Go","Netlink","QEMU"]
related: ["/articles/linux-network-os-go-userland","/articles/network-appliance-kernel-upgrades","/projects/clavirt"]
---

## Why I built HOP NOS {#design-goals}

When an appliance stops responding during an update, the path to its console may disappear with it. I wanted control over the entire cycle from the kernel build to the next boot. How would I select a known working image, preserve configuration and find out where a change stopped?

I separated three things that change at different rates. Replacing the kernel takes a reboot. The gateway service has its own lifecycle. Routing data can change while the system is running. Each change needs its own way to verify success and recover from failure.

## System architecture {#architecture}

{{< hop >}}

The first userspace process is an init program I wrote in Go. It mounts filesystems, brings up persistent storage, serves the console and supervises the gateway service. Configuration and operation records live outside the replaceable system images.

The gateway manages interfaces, addresses, policy routing and filtering. I use Netlink for a subset of the network operations. The Linux kernel forwards packets. I check a change by reading routes back from the kernel and testing connectivity from a client.

## Linux kernel engineering {#kernel}

I pin the Linux source revision and define required settings for the normal and recovery images. The profiles cover drivers, filesystem support and kernel hardening. Once Kconfig resolves dependencies, the build checks the resulting configuration against the requirements of each profile.

During the move to 7.x, a network driver gained a dependency. The driver was still in my input profile but missing from the resulting configuration. The build stopped. I corrected both profiles because I would need the same adapter during recovery.

I boot the image in QEMU first. On a physical test appliance I check the running kernel version, interface availability, address assignment, DNS and traffic from a client. [How I validate a kernel branch change](/articles/network-appliance-kernel-upgrades/).

## Go userland {#userland}

I chose Go for the code that has to run as soon as the device boots. I can build init and the gateway separately and exercise their state transitions with simulated failures. For instance, I can interrupt route installation between recording a change and committing the result.

Init starts the gateway and distinguishes a process launch, a readiness signal and an exit with an error. I correlate service state, event history and metrics when investigating a problem. A running process tells me little about whether a client can still send packets.

I wrote the HOP NOS userland in Go. The gateway manages network changes and checks their effects. I use the console to inspect the state of the appliance. In [Building the HOP NOS Userland in Go](/articles/linux-network-os-go-userland/) I explain why the gateway must distinguish a failed Netlink read from an empty routing table.

## Network management and CLI {#cli}

Tab completes commands in the interactive console. A question mark lists continuations available at the current privilege level. An ambiguous abbreviation requires more input.

I start an investigation with a few read-only commands.

- `show boot` reports boot state.
- `show services` reports service state.
- `show diag` produces a diagnostic summary.
- `show running-config` shows selected configuration fields in privileged mode.

The last command presents an operator view. Recovery also depends on persisted state and records of unfinished work. To change a policy, the gateway checks rule ownership, computes the required routes and verifies the result against the kernel.

In this session on the test appliance I checked the available commands and the boot state. Slot B was already confirmed. The next two excerpts come from earlier sessions.

{{< capture "hop-console" >}}

{{< capture "hop-completion" >}}

{{< capture "hop-services" >}}

{{< capture-note >}}

## Reliability and failure modes {#failures}

### A policy fails validation

If a requested rule conflicts with an existing rule owned by another component, I need to preserve that component’s state. The gateway reads the rules and rejects the change before installing the new policy. I investigate the conflict and revise the request before retrying.

### Only some routes changed

An old journal entry cannot tell me which routes the kernel has already accepted. The gateway records a pending change before writing the first route. On failure the record remains and blocks a competing policy change. I check ownership of the operation, restore the committed baseline and inspect the routes before retrying.

### The gateway process exits

Init records the exit and reports the failure. I want diagnostics to remain available even if forwarding has stopped. I inspect the event history and update state, restart the service if necessary and test client traffic. This recovery path depends on init itself still working.

### A new image fails to boot

I retain the confirmed image while trying its replacement. If the trial remains unconfirmed, the next ordinary boot can return to that image. A hung machine may still need a reset from the console. After fallback I check image identity, persistent data and network service.

### A kernel change breaks hardware compatibility

The build check catches missing driver dependencies. A failure to initialize the adapter can still surface only on real hardware. I stop promotion, return to the tested version and repeat the hardware exercise after correcting the issue.

### The management connection drops

A closed connection leaves the outcome unknown. The service interface distinguishes a complete reply from a disconnect. After reconnecting I check the service and update records first. If those are inconclusive, I need the console. Losing a session does not cancel the operation.

### Installed routes differ from the plan

The gateway reads routes after applying a change and reports a mismatch. A request for the same generation still has to account for actual kernel state. I check whether an interface changed or another rule appeared. The gateway cannot safely overwrite rules owned by another writer.

### Restoring the last working configuration

At boot the gateway restores the committed routing generation. When a policy change is pending, recovery checks whether the recorded operation owns that work. A mismatch stops recovery. I inspect the journal and the original inputs. Reverting the OS image and restoring routing policy are separate operations.

## Release engineering {#reproducible-images}

I version the kernel, userland, gateway and boot images independently. CI ties the artifacts together by checksum. I reuse those exact files for repeat tests. In QEMU I exercise installation, trial boot and fallback. On hardware I check a signed update, data persistence, a subsequent reboot and network service from a client.

I schedule a separate production window with console access and a tested return path. My acceptance criteria for the new kernel branch include a full day of observation with a scheduled routing data refresh. I keep an interrupted observation period separate from its replacement.

## Hardware validation {#validation}

On 14 December 2026 I checked that the appliance could return to the previous kernel after an unconfirmed trial. I then booted the same candidate again and confirmed it. I compared running kernel versions, boot identifiers and image identities. The table covers that hardware run.

| Check | Expected and observed behavior | Result |
| --- | --- | --- |
| Trial | Boot B while retaining A as the confirmed slot. Linux 7.3.8 ran in B with A still confirmed. | PASS |
| Fallback | Return to A after an unconfirmed trial. Linux 6.12.121 booted in A with no trial pending. | PASS |
| Confirmation | Confirm B after booting it again. B was both active and confirmed with Linux 7.3.8 running. | PASS |

## Upgrade and recovery testing {#boot-tests}

I kept the boot state, the data availability flag and the running kernel version in these three test report excerpts. The `slot` field identifies the running image. The `confirmed` field tells me which image the bootloader can return to.

{{< capture "hop-trial" >}}

{{< capture "hop-fallback" >}}

{{< capture "hop-confirmed" >}}

## Kernel qualification and project status {#status}

I qualify a kernel separately from confirming its boot slot. During [a longer observation run](/articles/network-appliance-kernel-upgrades/) the readiness metric was still available while some management requests went unanswered. I stopped the run. That observation alone could not identify the cause.

| Scope | Evidence as of 16 December 2026 |
| --- | --- |
| Production appliance | I deployed HOP NOS v0.1.6 with Linux 6.12.118-hardened. This records the version at rollout. |
| Hardware stage | I tested a trial boot of Linux 6.12.121-hardened, fallback to the previous image and a second trial with confirmation. |
| New kernel branch | Linux 7.3.8-hardened booted and was confirmed on stage. Stability validation is partial. Production qualification and deployment remain unverified. |
| Go userland | I verified Go 1.26.12 in a build of init and the gateway. |

I operate HOP NOS on my own hardware and keep its source private. I plan to support trial changes with confirmation for the full configuration.

## Engineering trade-offs {#tradeoffs}

Each additional adapter expands the test matrix for both the normal and recovery images. I own compatibility across the kernel, bootloader, gateway and persistent data. Removing a familiar diagnostic utility means deciding how I will investigate a failure without it. That makes the ability to diagnose a broken appliance part of my release criteria.
