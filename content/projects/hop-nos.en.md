---
title: "HOP NOS"
heading: "HOP NOS — Network Operating System"
seotitle: "HOP NOS — Linux Network Operating System in Go"
description: "HOP NOS is a Linux network operating system with a Go userland. A trial boot keeps the previous kernel available if the replacement fails on the appliance."
slugid: "hop-nos"
date: "2026-12-16"
lastmod: "2026-12-17T19:45:00Z"
short: "A Linux network operating system with a Go userland. It manages routing policy and supports trial boots with a fallback image."
weight: 2
tech: ["Linux","Go","Netlink","QEMU"]
---

## Overview {#overview}

HOP NOS is a network operating system built on Linux with a Go userland. The first userspace process mounts filesystems, brings persistent storage online, serves the console and supervises the gateway. Configuration and operation records are stored outside the replaceable system images.

Updates fall into three groups: replacing the kernel requires a reboot, the gateway service can restart on its own, and routes change while the system runs. A new kernel image boots as a trial. The `slot` field identifies the running image and `confirmed` names the last accepted one; while they differ, the next ordinary boot returns to the confirmed image.

## Architecture {#architecture}

{{< hop >}}

The gateway manages interfaces, addresses, policy routing and packet filters, and uses Netlink for a subset of these operations. Linux forwards packets. After a route change the gateway reads the kernel tables back and compares them with the intended result.

The kernel, userland, gateway and boot images have independent versions; CI associates the artifacts by checksum. Both system images are built from pinned Linux sources and checked against separate profiles of required drivers, filesystems and hardening options.
