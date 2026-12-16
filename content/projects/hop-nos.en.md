---
title: "HOP NOS"
description: "HOP NOS is a Linux-based network operating system in development for dedicated network appliances."
slugid: "hop-nos"
date: "2026-12-16"
lastmod: "2026-12-16"
short: "A Linux-based network operating system for appliances, with a focus on routing and configuration management."
weight: 3
tech: ["Linux","Go","Routing"]
related: ["/engineering"]
---

## Design goals

The system design pairs a hardened Linux kernel with a custom Go userland. The engineering focus is on routing, firewall policy and configuration management.

## Reproducible images

Network automation depends on knowing which system image a configuration targets. The goal is to make the image reproducible and keep the relationship between configuration and network behavior clear.
