---
title: "HOP NOS"
heading: "HOP NOS — Network Operating System"
seotitle: "HOP NOS — Linux Network Operating System in Go"
description: "Linux network operating system for x86-64 gateways. HOP SDN Core manages interfaces, routes and packet filtering."
slugid: "hop-nos"
date: "2026-12-16"
lastmod: "2026-12-21T15:02:00Z"
short: "A Linux network operating system with a Go userland. It manages routing policy and supports trial boots with a fallback image."
weight: 2
tech: ["Linux","Go","Netlink","QEMU"]
related: ["/articles/hop-nos-gateway"]
---

## Overview {#overview}

HOP NOS runs on x86-64 gateways. The system includes Linux, a Go init process, a console and HOP SDN Core. It supports VLANs, DHCP, DNS, IPv4 routing and traffic filtering.

## Architecture {#architecture}

{{< hop >}}

HOP SDN Core configures network policy. Linux forwards packets. Two boot slots support trial startup and fallback to the confirmed image. Configuration persists on the DATA partition.
