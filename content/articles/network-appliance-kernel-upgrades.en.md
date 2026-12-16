---
topic: "hop-nos"
seotitle: "Kernel Upgrades on Network Appliances"
title: "Kernel Upgrades in Network Appliances: Validation, Failure Modes and Recovery"
description: "A network driver disappeared from the resolved configuration during the HOP NOS move from Linux 6.12 to 7.x. How I caught it and what I test on hardware."
slugid: "network-appliance-kernel-upgrades"
date: "2026-12-16T16:39:01Z"
lastmod: "2026-12-16T17:27:40Z"
related: ["/projects/hop-nos","/articles/linux-network-os-go-userland","/articles/recoverable-vm-operations"]
---

## The missing driver

While preparing Linux 7.3.8 for [HOP NOS](/projects/hop-nos/), the build stopped at a required network driver. I opened the input profile and found the driver enabled. It was absent from the configuration Kconfig had produced.

On the new branch the driver needed additional support for the ethtool interface over Netlink. I added the dependency to both the normal and recovery profiles. Fixing only the first could have left me with a recovery environment that booted perfectly and could not see the adapter I needed.

## Which configurations I compare

My input profile expresses requirements. Resolving dependencies can change which options are available. I retain the resulting configuration with the build and check that each required value survived. That includes drivers, filesystems and kernel hardening settings.

When changing branches I compare three records.

1. **Appliance requirements.** Which devices and capabilities must be available during normal operation and recovery?
2. **The resolved configuration of the previous kernel.** What did the tested image actually provide?
3. **The resolved candidate configuration.** Which options disappeared, changed value or gained new dependencies?

Byte-for-byte equality across branches would be a poor acceptance test. I need to account for every difference that affects the appliance.

## Isolating a kernel change

For a comparable run I hold the gateway and userland versions constant. I record the kernel version and component checksums with the image. If I need to change the service while investigating a problem, I start a new series and keep the original observations.

In QEMU I check that the bootloader selects the intended image, init starts and persistent data survives a reboot. A virtual adapter cannot reproduce the behavior of a physical card. On hardware I check the running kernel, device discovery, addresses, routes and responses seen by a client.

## What one successful boot misses

During one observation period on Linux 7.3.8, the readiness metric remained available while some management requests went unanswered. I stopped the acceptance run. That evidence alone could not establish the kernel as the cause.

I keep the interrupted run, correlate the timing with kernel events and check whether a client continued receiving replies. For the next qualification run I require a full day on the same boot, including a scheduled routing data refresh. A reboot midway through changes the experiment.

## Exercising the return path

I ran the full cycle on hardware with Linux 6.12.121-hardened. After the first trial I returned to 6.12.118-hardened, booted the candidate a second time and confirmed it. At each transition I checked which image was actually running and whether the saved data was available.

On 14 December I booted Linux 7.3.8 on hardware, returned to 6.12.121 after the unconfirmed trial, then booted and confirmed 7.3.8. [Three records from that run](/projects/hop-nos/#boot-tests) show the active and confirmed slots at each step. A second boot entry helps only if the appliance can hand control back to the bootloader. A hung device may require console access and a reset. The independent recovery environment needs its own test.

## Deciding whether to release

I treat the build checks, a demonstrated return path and sustained observation as separate conditions. That is why I describe Linux 7.3.8-hardened as a hardware trial with acceptance still open. The documented production rollout used 6.12.118-hardened. A production kernel change needs a separate decision and a maintenance window with a tested recovery path.
