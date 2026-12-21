---
title: "CLAVIRT"
heading: "CLAVIRT — KVM management with libvirt and Terraform"
seotitle: "CLAVIRT — KVM, libvirt and Terraform"
description: "CLAVIRT manages KVM virtual machines through libvirt and an HTTP API written in Go. Try the read-only demo with clavirtctl or inspect a local Terraform plan."
slugid: "clavirt"
repo: "https://github.com/glebvmx/clavirt"
date: "2026-12-16"
lastmod: "2026-12-21T16:46:57Z"
short: "Manage KVM virtual machines through one API. Explore the Go source, try the read-only demo and inspect a Terraform plan."
weight: 1
tech: ["Go","KVM","libvirt","Terraform","SQLite"]
---

## Overview {#overview}

CLAVIRT manages KVM virtual machines on Linux. The `clavirtctl` client, the web interface and the Terraform provider submit changes through a common HTTP API, which checks the caller’s project, role and permission for each operation.

The daemon records an operation in SQLite before the executor changes the host. Each change carries the VM version it was prepared against, and an unresolved operation blocks conflicting changes on the same VM. When a response is lost, the client looks up the original request before retrying.

A cold migration separates disk transfer, ownership handover and startup. The destination stays off until the journal and the state of both hosts agree on ownership, so a connection lost after copying does not let both hosts start the guest.

## Developer alpha {#developer-alpha}

The [local demo](https://github.com/glebvmx/clavirt/blob/main/docs/getting-started.md) runs the API against a simulated host. It checks that `clavirtctl` can list virtual machines, the portal accepts a login and the server rejects writes.

The [CLAVIRT Terraform provider](https://github.com/glebvmx/clavirt/blob/main/terraform-provider-clavirt/README.md) includes an [HCL example](https://github.com/glebvmx/clavirt/tree/main/examples/terraform) with a VPC, a NAT gateway, an application load balancer (ALB) and managed PostgreSQL. The local plan shows nine proposed resources without creating infrastructure.

## Architecture {#architecture}

{{< clavirt >}}

Ansible prepares Linux hosts and installs components. The Go daemon records the operation, and the executor calls libvirt directly. QEMU runs the guest with KVM acceleration. SQLite holds VM versions, ownership, operation history and audit records.

Disk contents live outside the journal. For ZFS volumes the identity of the backing dataset matters: after recovery the same path may lead to a different volume, so the controller verifies storage identity before it starts a guest or attaches a disk.
