---
topic: "clavirt"
seotitle: "Designing Recoverable Virtual Machine Operations"
title: "Designing Recoverable Virtual Machine Operations"
description: "An interrupted cold migration can leave two intact copies of a VM. Ownership, revision history and the first destination boot determine whether rollback is safe."
slugid: "recoverable-vm-operations"
date: "2026-12-16T15:47:01Z"
lastmod: "2026-12-17T10:35:00Z"
related: ["/projects/clavirt","/articles/virtual-infrastructure-control-plane"]
---

A cold migration is supposed to be the boring kind of move: stop the guest, copy the disks, start it elsewhere. The hard part is the client’s view when the connection drops halfway — a transfer still running, a registered destination and a completed handover all look the same from the terminal. CLAVIRT is built around one rule: an unknown outcome keeps both copies intact until the evidence says which host owns the VM.

## Three outcomes behind one timeout {#a-timeout-is-an-incomplete-observation}

A VM is off for a cold migration. The client disconnects. From the terminal, three outcomes look identical. The transfer could still be running, the destination could already be registered, or the ownership change could have committed just before the reply was lost.

Repeating the entire transfer could overwrite a good copy. Starting the old guest could discard writes already accepted by its replacement. In [CLAVIRT](/projects/clavirt/), recovery starts with the original operation.

## Request, VM and storage identity {#three-identities-worth-keeping-separate}

**Request identity** combines the idempotency key with the original parameters. Changing the destination under the same key describes a different migration.

**VM identity** includes the machine identifier and revision. A guest can start and stop again while keeping the same name and apparent power state.

**Storage identity** extends to the dependencies of every disk. A top layer can copy cleanly and pass a hash check while its backing file remains accessible only on the source. The destination still lacks part of the data.

## The pause before startup {#why-i-separate-registration-from-startup}

Cold migration includes copy and verification time in the outage. That interval gives the operator a chance to inspect the destination before the guest can write to it.

1. Verify that the source is off, confirm capacity and rule out a conflicting destination.
2. Copy and verify the disk set and its dependencies. Keep the original intact.
3. Register the destination domain with libvirt while it is off. Verify its definition and record the ownership change.
4. Read back the owner and revision. Start the guest separately and check the application.

## Two ways to lose the reply {#working-through-the-interruption}

Suppose the destination domain exists while the journal still shows a transfer in progress. Resuming requires tying the verified copy to the original request and establishing the state of both hosts. Any discrepancy keeps the source protected and the destination intact for inspection.

A reply can also disappear after handover. If the journal already names the destination at the expected new revision, issuing another transfer would repeat completed work. The original record identifies the next unfinished step.

## When the rollback window closes {#a-rollback-window-that-closes-on-first-use}

Suppose the move committed at revision 18. If that revision is still current and the destination has never started, the retained source may still be usable. Both sides must be off, identities and disk contents must match, and the reverse handover must commit before startup.

Now suppose the new guest started, wrote a single database row and stopped. Both machines are off again. The old copy lacks that row. Even if the operator cannot see the individual write, a start followed by a stop is enough to rule out a simple return to the source.

Recovery preserves the current owner and both copies. The choices are to move the current data back or restore a known recovery point within an explicit data loss budget.

## Testing the boundary {#how-i-test-the-boundary}

Tests cover refusal of a running source, insufficient capacity and an occupied destination. A separate case rejects cleanup of an unfinished transfer. An unknown outcome must keep the operation guarded.

Passing these tests is not enough for lab validation. Only one host may start the guest, the guest must boot and the application must read a known record. The same principle applies to [disaster recovery](/projects/clavirt/#recovery). The previous recovery point stays available until the application data has been verified.

Rolling a migration back is easy only while nobody has used the new copy. After that, recovery means choosing between moving the current data back and restoring a recovery point — and I would rather make that choice from a verified state than from a timeout.
