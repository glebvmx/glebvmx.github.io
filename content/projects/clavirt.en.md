---
title: "CLAVIRT"
heading: "CLAVIRT — Virtual Infrastructure Platform"
seotitle: "CLAVIRT — Virtual Infrastructure Platform"
description: "CLAVIRT manages KVM virtual machines on Linux. Its Go control plane journals operations in SQLite and prevents conflicting changes while an outcome is unknown."
slugid: "clavirt"
date: "2026-12-16"
lastmod: "2026-12-16T19:45:42Z"
short: "A KVM management platform. A Go controller tracks VM ownership across hosts and records each step of a migration in SQLite."
weight: 1
tech: ["Go","KVM","libvirt","SQLite"]
related: ["/articles/virtual-infrastructure-control-plane","/articles/recoverable-vm-operations"]
---

## Ownership during a cold migration {#why-i-built-a-control-plane}

A client can lose its connection just as the last disk finishes copying. Both hosts now have the files they need to start the guest. Neither copy establishes which host owns the VM.

CLAVIRT separates disk transfer, ownership handover and startup. The destination stays off until the operation journal and the state of both hosts agree on ownership.

## Architecture

{{< clavirt >}}

Ansible prepares Linux hosts and installs components. The `clavirtctl` client, web interface and Terraform provider submit changes through a common HTTP API. The server checks the caller’s project, role and permission for each operation.

The Go daemon records an operation before the executor changes the host. SQLite holds VM versions, ownership, operation history and audit records. The executor calls libvirt directly. QEMU runs the guest with KVM acceleration.

Storage holds the disk contents separately from the journal. For ZFS volumes, the identity of the backing dataset matters. After recovery, the same path may lead to a different volume.

## An interrupted VM start {#interrupted-start}

A lab test on 4 November 2026 interrupted a start operation. The guest was off before the request. By the time libvirt reported the domain state, the hypervisor had started the guest and the controller still had an open journal entry.

### The controller’s decision {#cli}

After restart, the controller could not establish the outcome and blocked the operation. The API response identifies the stage at which reconciliation stopped.

{{< capture "clavirt-reconcile" >}}

HTTP 200 applied to the reconciliation request. The original start operation remained `blocked`. A second start request returned HTTP 409.

{{< capture "clavirt-repeat" >}}

{{< capture-note >}}

## Recovery and failure testing {#validation}

| Check | Acceptance criterion | Result |
| --- | --- | --- |
| Duplicate protection | The controller rejects a second start while the first outcome is unknown. | PASS |
| Disk file identity | The inode stays the same. File contents require a separate integrity check. | PASS |
| Recovery completion | The journal records a verified outcome. This run ended with the operation still blocked. | PARTIAL |

Before releasing the block, the operator needs to establish ownership, domain state and disk identity. An [interrupted migration](/articles/recoverable-vm-operations/) requires that evidence from two hosts.

## Conditions for a safe change {#five-decisions-that-shape-operations}

- **Authority.** The API applies the same permission checks to every client.
- **Plan validity.** Each change carries the VM version it was prepared against.
- **Exclusion.** An unresolved operation guards the VM against conflicting changes.
- **Startup.** Defining a domain at the destination leaves it off pending handover.
- **Recovery.** A consistent control-plane checkpoint refers to a specific VM backup.

## Partial failures {#failures}

A SQLite transaction ends at the database boundary. A libvirt call can change a host just before the final journal write fails. Recovery depends on which steps still have verifiable results.

### The client loses the response

The client looks up the original request before retrying. Operations that support replay take the same idempotency key and parameters. An unknown outcome requires a host check before another change.

### A daemon restarts during a backup

A local lock excludes another daemon using the same lock. Recovery leaves work with a live owner and blocks an abandoned attempt for inspection. The operator checks the output and the previous writer before resuming. A local lock cannot isolate another host.

### Two operators change the same VM

The store checks both the VM version and any operation holding the resource. A conflict forces the second client to reread the VM. Substituting the latest version without [reviewing the plan](/articles/virtual-infrastructure-control-plane/) would defeat the check.

### A cold migration stops after copying

The operator verifies source power, destination identity and the copied data. An uncertain transfer keeps the source protected. Once the evidence agrees, the original operation can resume. The journal records the new owner before a separate request starts the guest.

### The host changed but the journal did not

A domain definition may already exist after a failed journal write. When the source copy is retained, a matching definition, storage identity and stopped state allow recovery to accept the result without defining the domain again. A mismatch or a running guest keeps the operation blocked and both copies intact for inspection.

### Storage disappears or changes identity

Startup or attachment stops if the expected storage or files cannot be verified. Restoring access requires another identity check. Creating an empty replacement at the old path would hide the failure.

### A backup ends with incomplete output

Restore requires a manifest, matching hashes and a completion record. The previous verified copy remains available while the interrupted transfer is investigated. A trial restore tests whether the application can actually start.

### An update fails halfway through

The upgrade phase and database schema determine whether rollback is safe. While the old package remains compatible, the operator can stop the writer and restore that package. Once the journal has crossed the compatibility boundary, recovery needs a compatible reader and an inventory check before writes resume.

### The control-plane database is lost

The previous writer must be isolated first. A separate restore opens for inspection against the selected VM recovery point. A possible second owner or an unexplained disk change keeps the replacement controller from writing.

## Backup and disaster recovery {#recovery}

A SQLite checkpoint describes the expected disks. A VM archive supplies their contents. Recovery needs a pair that agrees on guest state and ownership version.

1. Associate a consistent SQLite snapshot with the VM archive and owner version.
2. Verify hashes, schema, inventory and the recovered API in isolation.
3. With the guest off, match the domain definition to its disks and exclude the former writer.
4. Boot the isolated guest and check application data. Retain the previous recovery point until verification finishes.

### Restoring a VM and its application in the lab

In a separate exercise, a test VM was restored from a backup on another host with the previous writer isolated. After startup the expected volume was present and the application data hash matched.

| Measurement | Single lab restore |
| --- | --- |
| Age of the recovery point | 6 minutes 48 seconds |
| Recorded recovery time | 49 seconds |

**Design targets** are an RPO of up to 24 hours and an RTO of up to four hours. A single test VM cannot predict downtime for other applications. Scheduled backups have been tested in the lab. Three generations are a proposed retention policy. Fleet coverage and automatic rotation remain unverified.

## Operational experience {#practice}

The platform runs application and database services on the author’s own hardware. Production workloads are separate from staging. A dedicated lab supports migrations, upgrades and recovery exercises.

During one API restart all 14 running VM processes survived. That observation covers process continuity during the restart. Application availability inside each guest requires a separate probe.

The operation journal records changes. Prometheus metrics track execution and reconciliation. A responsive API can coexist with a blocked operation.

## Trade-offs and limits

**Go and libvirt.** The daemon and CLI share request types. Native libvirt calls still depend on system libraries. After a disconnect, work on the host can outlive the client session.

**SQLite.** A local journal simplifies isolated recovery. One writer holds authority at a time. Accepting independent writes at multiple sites during a partition would require changes to both storage and the handover protocol.

**Cold migration.** Downtime provides a window to inspect the disks. The first write at the destination can make the source copy stale. Returning then requires a reverse transfer or a restore with an agreed loss budget. CLAVIRT provides no automatic failover or distributed consensus.
