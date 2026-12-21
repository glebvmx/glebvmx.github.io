---
title: "CLAVIRT"
heading: "CLAVIRT — Virtual Infrastructure Platform"
seotitle: "CLAVIRT — Virtual Infrastructure Platform"
description: "CLAVIRT manages KVM virtual machines on Linux. Its Go control plane journals operations in SQLite and prevents conflicting changes while an outcome is unknown."
slugid: "clavirt"
date: "2026-12-16"
lastmod: "2026-12-21T15:02:00Z"
short: "A KVM management platform. A Go controller tracks VM ownership across hosts and records each step of a migration in SQLite."
weight: 1
tech: ["Go","KVM","libvirt","SQLite"]
related: ["/articles/clavirt-vm-lifecycle"]
---

## Overview {#overview}

CLAVIRT manages KVM virtual machines on Linux. Operators create VMs, attach ports and volumes, inspect state and request power changes. The CLI, web interface and Terraform provider use one HTTP API.

## Architecture {#architecture}

{{< clavirt >}}

A Go service records requests in SQLite before calling libvirt. The journal tracks expected state and operation history. After a lost response the service checks the observed domain state.
