---
title: "CLAVIRT"
heading: "CLAVIRT — KVM management with libvirt and Terraform"
seotitle: "CLAVIRT — KVM, libvirt and Terraform"
description: "Manage KVM virtual machines with libvirt and explore CLAVIRT managed services. Plan PostgreSQL 17, an ALB, a VPC and a NAT Gateway with the Terraform provider."
slugid: "clavirt"
repo: "https://github.com/glebvmx/clavirt"
date: "2026-12-16"
lastmod: "2026-12-21T16:56:27Z"
short: "CLAVIRT manages KVM virtual machines through libvirt. Explore Managed PostgreSQL 17, an application load balancer (ALB), VPC subnets, security groups and a NAT Gateway in a local Terraform plan."
weight: 1
tech: ["Go","KVM","libvirt","Terraform","SQLite"]
---

## Managed services and networking {#managed-services}

The [CLAVIRT Terraform provider](https://github.com/glebvmx/clavirt/blob/main/terraform-provider-clavirt/README.md) models an application and its private database. The [local plan](https://github.com/glebvmx/clavirt/tree/main/examples/terraform) proposes nine resources without creating them.

- [Managed PostgreSQL 17](https://github.com/glebvmx/clavirt/blob/main/examples/terraform/postgresql.tf) pairs a primary with a standby. The example sets seven days of backup retention, enables deletion protection and defines a reporting role and database.
- The [application load balancer (ALB)](https://github.com/glebvmx/clavirt/blob/main/examples/terraform/alb.tf) routes HTTP requests by host and path. The example specifies a certificate, a health check and a Git SSH target.
- The [VPC and NAT Gateway](https://github.com/glebvmx/clavirt/blob/main/examples/terraform/network.tf) example places the application and database in separate subnets. Only the application subnet uses outbound NAT. A security group allows DNS and HTTPS traffic.

## Overview {#overview}

CLAVIRT manages KVM virtual machines on Linux. The `clavirtctl` client, the web interface and the Terraform provider submit changes through a common HTTP API, which checks the caller’s project, role and permission for each operation.

The daemon records an operation in SQLite before the executor changes the host. Each change carries the VM version it was prepared against, and an unresolved operation blocks conflicting changes on the same VM. When a response is lost, the client looks up the original request before retrying.

A cold migration separates disk transfer, ownership handover and startup. The destination stays off until the journal and the state of both hosts agree on ownership, so a connection lost after copying does not let both hosts start the guest.

## Developer alpha {#developer-alpha}

The [local demo](https://github.com/glebvmx/clavirt/blob/main/docs/getting-started.md) runs the API against a simulated host. It checks that `clavirtctl` can list virtual machines, the portal accepts a login and the server rejects writes.

## Architecture {#architecture}

{{< clavirt >}}

Ansible prepares Linux hosts and installs components. The Go daemon records the operation, and the executor calls libvirt directly. QEMU runs the guest with KVM acceleration. SQLite holds VM versions, ownership, operation history and audit records.

Disk contents live outside the journal. For ZFS volumes the identity of the backing dataset matters: after recovery the same path may lead to a different volume, so the controller verifies storage identity before it starts a guest or attaches a disk.
