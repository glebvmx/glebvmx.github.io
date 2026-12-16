---
topic: "clavirt"
seotitle: "Designing Recoverable Virtual Machine Operations"
title: "Designing Recoverable Virtual Machine Operations"
description: "A cold migration can leave two intact disks and one unanswered request. I use ownership, version checks and a separate start to decide what can safely happen next."
slugid: "recoverable-vm-operations"
date: "2026-12-16T15:47:01Z"
lastmod: "2026-12-16T15:47:01Z"
related: ["/projects/clavirt","/articles/virtual-infrastructure-control-plane"]
---

## A timeout is an incomplete observation

Consider a stopped VM moving between two hosts. The operator’s terminal loses its connection. The copy may be incomplete, the destination may already be defined, or the journal may have committed the handover just before the connection closed.

Rerunning the whole transfer is tempting. I could overwrite a good copy, create a second request for the same change or bring back a machine whose replacement has already accepted writes. My recovery procedure starts by reconstructing the original operation.

## Three identities worth keeping separate

**Request identity** answers whether this is the same intended change. I keep the idempotency key and the original parameters together. The same key with a different destination cannot stand for the same migration.

**VM identity and version** tell me which machine the operation was allowed to change. A matching name is insufficient. A later start and stop can leave the same visible power state with a different history.

**Storage identity** tells me whether I am looking at the right bytes. I check the disk set and its backing dependencies. For a layered disk image, copying just the top image can leave it dependent on a backing file that the destination cannot read.

## Why I separate registration from startup

One approach would combine copy, registration and boot into a single user action. That is convenient until the operator needs to distinguish “ready to run” from “has already written data.” I keep a deliberate pause between those two states in the cold migration path.

1. Verify that the source is off, check capacity and rule out a conflicting destination.
2. Copy and verify the disk set. Keep the original intact.
3. Register the destination with libvirt while it is off. Confirm the definition and record the ownership change.
4. Read back the owner and version. Issue a separate start, then check the guest and application.

The downtime includes the copy and verification. I accept that cost when I need a clear opportunity to inspect the result before a guest can write.

## Working through the interruption

Suppose the destination already has a domain definition and the journal still shows the move in progress. I look up the original operation, its recorded progress and the actual state on both hosts. The existence of the domain proves very little on its own.

If the operation owns the verified copy and the required checks pass, I can resume the original intent. If the transfer outcome is unknown, I keep the source protected and the partial destination intact. A fresh key would describe another operation and make the evidence harder to interpret.

There is a second interruption worth testing. The ownership commit may have succeeded while its response was lost. The useful check now is whether the journal already names the destination at the expected new revision. Sending another move would be the wrong recovery action.

## A rollback window that closes on first use

Imagine that the move committed at revision 18 and the destination has never started. A return to the retained source is a candidate only while the committed revision remains unchanged. I check both sides are off, verify identities and disk contents again, and wait for a confirmed reverse ownership change before allowing a start.

Now start the destination, let the application write one record, then stop it. Both machines are off again. Their histories differ by at least one write. Even if I cannot observe that write directly, a start followed by a stop has already closed the simple rollback window.

I retain the current owner and both copies. The next decision is whether to transfer the current bytes back or restore a known recovery point with an explicit data-loss budget. Automatically picking the older copy would turn a recoverable interruption into silent data loss.

## How I test the boundary

I use tests that refuse a running source, insufficient capacity, an occupied destination and cleanup of an unfinished transfer. I also check that an uncertain outcome keeps the operation guarded. These are useful tests even when no VM boots.

On a test system I need more evidence. I check that only one side is authorized, start the guest separately and read a known application record. A successful transfer and a running QEMU process answer different questions. Neither tells me whether the application sees the expected data.

That distinction also guides my [disaster recovery checks](/projects/clavirt/#recovery). I keep the older recovery point until I know which application state I have actually recovered.
