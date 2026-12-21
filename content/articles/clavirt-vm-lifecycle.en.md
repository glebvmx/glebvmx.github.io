---
topic: "clavirt"
seotitle: "VM lifecycle in CLAVIRT"
title: "CLAVIRT architecture and the virtual machine lifecycle"
description: "VM control through the API, operation journaling, networking and recovery after a lost response. Project status is Alpha."
slugid: "clavirt-vm-lifecycle"
date: "2026-12-21T15:02:00Z"
lastmod: "2026-12-21T15:02:00Z"
related: ["/projects/clavirt","/articles/hop-nos-gateway"]
---

CLAVIRT manages Linux KVM virtual machines through libvirt. SQLite stores resource definitions and the operation journal. The service obtains the current state of each VM from the hypervisor.

## Control interfaces

The web interface, `clavirtctl` and the Terraform provider share the [CLAVIRT API](/projects/clavirt/#architecture). The server checks project membership, permissions and the expected resource version.

Ansible prepares hosts and installs the software. A persistent Go service starts and stops virtual machines. These operations can continue when the build system is unavailable.

## Creating and starting a VM

Before changing the host, the service records the request. The executor prepares disks and network attachments, defines the libvirt domain and checks the resulting configuration. QEMU runs the guest with KVM acceleration. Application readiness inside the guest requires a separate check.

{{< flow "Start request" "API · project and VM version" "SQLite · operation record" "libvirt · start and observe" "The service records the outcome after reading the domain state." >}}

## Lost response

A VM may already be running when the client loses the response to a start request. The client looks up the original operation by request ID. The service reconciles the record with the observed domain state.

| State | Action |
| --- | --- |
| Complete | Read the saved result and new VM version |
| Running | Wait for the original operation |
| Unknown outcome | Keep conflicting changes blocked pending reconciliation |
| Stale version | Read the current state and reassess the change |

## Networking and storage

A port connects a VM to a VPC subnet. Internet access through NAT requires both a subnet route and a matching egress rule. Publishing an application through a load balancer is a separate operation.

{{< flow "VM egress" "VM network port" "Access policy and route" "NAT gateway" "The access policy controls which traffic can use the subnet route." >}}

Root disks and data volumes have different deletion policies. For a ZFS volume the service checks the dataset identity. A restore can place a different dataset at the same path. A mismatch requires reconciliation before attachment.

## Migration and recovery

Cold migration starts with a stopped VM. After copying disks, the service checks both hosts and records the transfer of ownership. Starting the destination is a separate operation. Uncertain ownership blocks startup.

A disk snapshot captures a point in time. Backup validation requires restoring the VM in isolation, checking guest startup and reading known application data.

## Alpha limitations

Operation support depends on the disk type, network profile and host configuration. A cold migration test covers the profile under test. Application availability and recovery time require separate measurements.
