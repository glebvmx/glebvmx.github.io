---
title: "CLAVIRT"
heading: "CLAVIRT — Virtual Infrastructure Platform"
seotitle: "CLAVIRT — Virtual Infrastructure Platform"
description: "I built CLAVIRT to manage KVM virtual machines on Linux. Its Go control plane tracks ownership, checks storage and records what to recover after a failure."
slugid: "clavirt"
date: "2026-12-16"
lastmod: "2026-12-16T19:08:25Z"
short: "I built a virtual infrastructure platform for KVM. Its Go control plane records operations in SQLite so I can recover interrupted VM migrations."
weight: 1
tech: ["Go","KVM","libvirt","SQLite"]
related: ["/articles/virtual-infrastructure-control-plane","/articles/recoverable-vm-operations"]
---

## Why I built a control plane

Existing virtualization platforms handle everyday work well, from provisioning a VM to moving it between hosts. For my own infrastructure, I wanted to decide exactly when automation could resume after a failure and when it had to stop and wait for me.

Suppose the disks finish copying just as the migration client loses its connection. Both hosts now have enough data to start the guest. Which one has the right to do so? Repeating the command could make recovery harder.

That question shaped CLAVIRT. I separated copying the disks, handing over control and starting the guest. The journal records the original request and the steps I can verify. If ownership is still unclear, the destination stays off while I compare the journal with what actually happened on both hosts.

## Architecture {#architecture}

{{< clavirt >}}

I use Ansible to bootstrap Linux hosts and roll out components. The CLI, web interface and Terraform provider submit changes through the management API. The API checks the caller’s project, role and permission for the operation. An authenticated connection alone gives no authority to move a VM.

The Go daemon records an operation before the executor changes the host. SQLite stores VM versions, ownership, operation history and audit records. The executor calls libvirt directly. QEMU runs the guest using KVM. Disk contents live in storage, outside the journal. On ZFS-backed paths I verify the identity of the backing dataset before using a volume.

## An interrupted VM start {#interrupted-start}

What should the controller do if a start request is interrupted but the VM is already running? Retrying risks a second execution. Seeing a running guest alone gives me too little evidence to close the original journal entry.

On 4 November 2026 I reproduced that failure in the lab. The VM was off before the request. I interrupted the start operation and checked the domain through libvirt. By then the hypervisor had already started the guest.

### What the management API reported {#cli}

I wrote `clavirtctl` in Go to work with the management API. I use it to check what the controller has decided. After restart, the controller could not establish the outcome from the journal and blocked the operation.

{{< capture "clavirt-reconcile" >}}

The reconciliation request returned HTTP 200. The controller had processed my request, yet the original start operation remained blocked. To test the guard against duplicate execution, I requested another start in the lab. The API rejected it with HTTP 409.

{{< capture "clavirt-repeat" >}}

{{< capture-note >}}

## Recovery and failure testing {#validation}

| Check | What I verified | Result |
| --- | --- | --- |
| Duplicate protection | The controller refused a second start while the first outcome was unknown. | PASS |
| Disk file identity | The inode stayed the same. Checking file contents would require a separate integrity test. | PASS |
| Recovery completion | The journal still showed a blocked operation. I did not verify final closure in this run. | PARTIAL |

Before allowing another change I check ownership, domain state and disks. An [interrupted migration](#failures) adds another question. Which of the two hosts has the right to start the guest?

## Five decisions that shape operations

- **Safety by default.** I separate defining a VM from powering it on. A prepared destination stays off while ownership is unresolved.
- **Predictable operations.** I require a matching version for a change. A stale request has to be reviewed against current state.
- **Failure-aware design.** I keep a guard on the affected VM when the outcome is uncertain. A new request cannot simply take over.
- **Recoverability.** I bind a consistent control-plane checkpoint to a selected VM backup and verify both before recovery.
- **Infrastructure control.** I give lifecycle changes one route through the API. Host setup and guest ownership have separate responsibilities.

## Failure-aware design {#failures}

A SQLite transaction cannot commit a change inside libvirt. I treat the gap between them as an ordinary operating condition. The cases below describe specific recovery paths. Some end with an operator decision.

### The client loses the response

**Preserve one operation.** After a timeout I look up the original request. On paths that support replay, I send the same parameters with the original idempotency key. A changed request needs a fresh review. If the journal cannot establish the outcome, I inspect the host before authorizing another effect.

### A daemon restarts during a backup

**Keep one writer.** A local process lock excludes another cooperating daemon using the same lock. Recovery checks whether the worker still owns the operation. It leaves a live owner alone and blocks an abandoned attempt for inspection. I check the output and the former writer before resuming. A local lock cannot isolate a different host.

### Two operators change the same VM

**Reject stale work.** Both clients can read the same VM version. The store checks the version and any operation already holding the VM. A conflicting request fails admission. I reread the VM, compare the pending work with the intended change and decide whether the second action is still necessary.

### A cold migration stops after copying

**Keep a single owner.** I check source power, destination identity and the copied bytes. An uncertain transfer keeps the operation blocked and the source protected. I can resume the original request once the evidence agrees. The destination is defined off. Ownership changes in the journal before I issue a separate start.

### The host changed but the journal did not

**Preserve evidence of partial work.** A domain definition may exist even though the final write failed. On the retained-copy path I verify the definition, storage and stopped state. A matching definition can be accepted without redefining it. A different or running domain keeps the operation blocked. I preserve both copies until I can explain the mismatch.

### Storage disappears or changes identity

**Never attach the wrong data.** A familiar mount path can point to a different dataset after recovery. If the expected storage identity or files cannot be verified, I stop the start or attachment, restore access and compare identities again. Creating an empty replacement at the same path would hide the failure.

### A backup ends with incomplete output

**Keep the last verified recovery point.** I check the manifest, content hashes and completion record. An incomplete transfer is ineligible for restore. I retain the previous verified copy and inspect the interrupted attempt before resuming or taking another backup. A checksum alone cannot show that the application will start.

### An update fails halfway through

**Keep the binary and state compatible.** I check the recorded upgrade phase, schema and active writer. Before a supported rollback boundary I can return to the pinned earlier package with the writer stopped. Once the journal has advanced beyond that boundary, I must use a compatible recovery path and verify the inventory before admitting writes.

### The control-plane database is lost

**Re-establish who can write.** I isolate the previous writer, restore a consistent snapshot separately and verify the inventory against the selected VM recovery point. I start with read-only checks. If I cannot exclude the previous writer or account for changed disks, I keep the replacement inactive.

## Backup and disaster recovery {#recovery}

A database backup tells me which disks the controller expects. A VM backup supplies their contents. I need both, and I need to know whether they describe a compatible moment.

1. Capture SQLite consistently and associate the checkpoint with the selected VM archive and owner version.
2. Verify hashes, schema and inventory in isolation. Check the recovered API before allowing changes.
3. Verify the VM definition and disk identities with the guest off. Exclude the former owner before granting write access.
4. Boot the isolated guest and check application data. Keep the previous recovery point until the result is understood.

### Restoring a VM and its application in the lab

In a separate exercise I isolated the previous writer and restored a test VM from a backup on another host. In the isolated environment I checked that the volume was intact and verified the application data hash.

| Measurement | Single restore exercise |
| --- | --- |
| Age of the recovery point | 6 minutes 48 seconds |
| Recorded recovery time | 49 seconds |

This single run cannot predict data loss or downtime for other applications.

**Design targets.** I plan for an RPO of up to 24 hours and an RTO of up to four hours. I tested scheduled backups in the lab. Keeping three generations is a proposed retention policy. I still need to verify coverage across the fleet and automatic rotation.

## Where I use it {#practice}

I run production and staging workloads separately on my own hardware, including application and database services. I use a dedicated test environment for migrations, upgrades and recovery exercises. During one API restart I checked that all 14 running VM processes survived. That count belongs to the restart check. It says nothing about the current total or the health of each application.

I use the operation journal to trace changes and Prometheus metrics to follow execution and reconciliation. A healthy API can coexist with a blocked operation. During review I look at both, then verify the guest separately.

## Trade-offs and limits

**Go** lets me share typed operation contracts across the daemon and CLI. The native libvirt integration still needs system libraries. **libvirt** gives me a structured interface for reading and changing domains. I still have to account for work that finishes after the client stops waiting.

**SQLite** keeps the journal local and makes isolated recovery manageable. The price is one authoritative writer and explicit handover. If independent sites needed to accept writes during a partition, I would revisit the ownership protocol and the database together.

Cold migration buys me a clear point at which to verify the disks. It costs downtime. Once the destination has started, the retained source may be stale. I then need a verified reverse transfer or a restore with an explicit loss budget. CLAVIRT offers no automatic failover or distributed consensus.
