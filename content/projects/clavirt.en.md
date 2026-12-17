---
title: "CLAVIRT"
heading: "CLAVIRT — Virtual Infrastructure Platform"
seotitle: "CLAVIRT — Virtual Infrastructure Platform"
description: "CLAVIRT manages KVM virtual machines on Linux. Its Go control plane journals operations in SQLite and prevents conflicting changes while an outcome is unknown."
slugid: "clavirt"
date: "2026-12-16"
lastmod: "2026-12-17T19:45:00Z"
short: "A KVM management platform. A Go controller tracks VM ownership across hosts and records each step of a migration in SQLite."
weight: 1
tech: ["Go","KVM","libvirt","SQLite"]
---

## Overview {#overview}

CLAVIRT manages KVM virtual machines on Linux. The `clavirtctl` client, the web interface and the Terraform provider submit changes through a common HTTP API, which checks the caller’s project, role and permission for each operation.

The daemon records an operation in SQLite before the executor changes the host. Each change carries the VM version it was prepared against, and an unresolved operation blocks conflicting changes on the same VM. When a response is lost, the client looks up the original request before retrying.

A cold migration separates disk transfer, ownership handover and startup. The destination stays off until the journal and the state of both hosts agree on ownership, so a connection lost after copying does not let both hosts start the guest.

## Architecture {#architecture}

{{< clavirt >}}

Ansible prepares Linux hosts and installs components. The Go daemon records the operation, and the executor calls libvirt directly. QEMU runs the guest with KVM acceleration. SQLite holds VM versions, ownership, operation history and audit records.

Disk contents live outside the journal. For ZFS volumes the identity of the backing dataset matters: after recovery the same path may lead to a different volume, so the controller verifies storage identity before it starts a guest or attaches a disk.
