---
topic: "hop-nos"
seotitle: "Linux Kernel Upgrades in Network Appliances"
title: "Linux Kernel Upgrades in Network Appliances"
description: "A network driver disappeared from the HOP NOS configuration on Linux 7.3.8. A Kconfig dependency, two hardware fallback tests and an unfinished stability run explain the release decision."
slugid: "network-appliance-kernel-upgrades"
date: "2026-12-17T09:00:00Z"
lastmod: "2026-12-17T10:35:00Z"
related: ["/projects/hop-nos","/articles/linux-network-os-go-userland","/articles/recoverable-vm-operations"]
---

Linux 7.3.8 for HOP NOS builds, boots and falls back, but I have not promoted it. The build gate caught a network driver that disappeared from the generated configuration, the hardware return path worked twice, and a longer stability run stopped early with a readiness gap I cannot explain yet. This is the evidence behind that decision.

## The missing driver

The Linux 7.3.8 build for [HOP NOS](/projects/hop-nos/) stopped at a required network driver. The input profile enabled it, but the configuration that Kconfig produced did not contain it.

In the new kernel branch the driver required additional support for the ethtool Netlink interface. Both the normal and recovery profiles needed that dependency. Fixing only the normal image could have left an appliance with a recovery environment that booted successfully and could not see its network adapter.

## Three inputs to a configuration review {#which-configurations-i-compare}

The input profile sets requirements. Kconfig resolves dependencies and determines which options reach the kernel build. A branch change calls for comparing three records.

1. **Appliance requirements.** Mandatory drivers, filesystems and hardening settings for each boot mode.
2. **The previous kernel’s resolved configuration.** Features available in the tested image.
3. **The candidate’s resolved configuration.** Changed values, missing options and new dependencies.

A byte comparison will find many differences. The release decision depends on which of them removes a required capability. Keeping the resolved configuration with each build makes that assessment possible later.

## Isolating a kernel change

The gateway and userland stay at fixed versions throughout a test series. The image record includes the kernel version and component checksums. If investigation requires a service change, that change starts a new series and preserves the earlier observations separately.

QEMU exercises image selection, PID 1 startup and data persistence across reboots. A physical adapter adds its own constraints. On hardware the checks extend to device discovery, address assignment, installed routes and responses seen by a client.

## What one successful boot misses

During an extended Linux 7.3.8 run, the readiness metric remained available while some management requests went unanswered. The run stopped. The observations establish a discrepancy between readiness and management availability. Its connection to the kernel change remains unknown.

Further investigation requires comparing the timing of kernel events with client responses during the same interval. Qualification requires 24 continuous hours within a single boot, including a scheduled routing data refresh. Adding together two intervals on either side of a reboot would change the experiment.

## Exercising the return path

Two separate hardware runs tested fallback. In the first, a trial of Linux 6.12.121-hardened returned to 6.12.118-hardened. A second boot of 6.12.121 ended in confirmation.

On 14 December 2026, version 6.12.121 itself served as the fallback for Linux 7.3.8. [Three boot records](/projects/hop-nos/#boot-tests) show the sequence: the first trial booted 7.3.8 in slot B while A stayed confirmed, the fallback returned to 6.12.121 in A, and the second trial confirmed B. Each transition included a check of the running kernel and access to saved data.

Fallback requires the appliance to hand control back to the bootloader. A hung device may need console access and a reset. The independent recovery environment also needs its own test.

## Release criteria {#deciding-whether-to-release}

Build checks establish which capabilities the image includes. A hardware trial exercises the return path. Sustained observation catches failures that surface only after startup. This last condition remains open for Linux 7.3.8-hardened.

The documented production rollout used 6.12.118-hardened. Changing branches on the production appliance requires a separate decision and a maintenance window with a tested recovery path.

So my answer to “can we ship 7.3.8?” is still no. What would change it: a clean 24-hour run in one boot, kernel event logs matched against the unanswered management requests, and a separate test of the recovery environment. Until then the production appliance stays on 6.12.118-hardened.
