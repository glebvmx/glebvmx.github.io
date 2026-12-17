---
topic: "clavirt"
seotitle: "Designing a KVM Control Plane in Go"
title: "Designing a KVM Control Plane in Go"
description: "A Terraform plan can go stale while a VM is running. CLAVIRT uses VM versions and a SQLite journal to decide which changes can reach libvirt."
slugid: "virtual-infrastructure-control-plane"
date: "2026-11-12T09:00:00Z"
lastmod: "2026-12-17T10:35:00Z"
related: ["/projects/clavirt","/articles/recoverable-vm-operations"]
---

I keep running into the same gap between Terraform and reality: a plan is a snapshot, and by the time someone approves it, the VM may already have a third disk. A lock does not help — it only covers the moment of apply. CLAVIRT gives every VM a version and refuses writes prepared against an older one.

## A free lock and a stale plan {#what-i-wanted-to-control}

A Terraform plan describes a VM with two disks. While the plan awaits approval, an operator attaches a third volume through the CLI. By the time Terraform applies the plan, the lock is free and the VM is running. The approved disk layout is already out of date.

Locking controls concurrent access. [CLAVIRT](/projects/clavirt/) also needs a VM version to detect changes between the original read and the eventual write.

## Two clients, one revision {#the-second-client-changes-the-problem}

Suppose the plan targeted revision 12. Attaching the volume advanced the VM to revision 13. The pending request still carries 12, so the server rejects it before contacting the hypervisor.

A client could fetch revision 13 and substitute it into the old request. That would satisfy the version check even though nobody reviewing the plan saw the third disk. A conflict requires comparing the plan with the current VM definition again.

## Where authority belongs {#where-i-put-authority}

Client-side enforcement would require the CLI, Terraform provider and recovery tools to handle races in exactly the same order. A small difference in one client could let a stale plan through.

A single HTTP API admits lifecycle changes for all three. The server checks project permissions and decides whether the operation may proceed. Ansible handles Linux host preparation separately.

## The SQLite transaction boundary {#a-narrow-transaction}

Admission ties three conditions together in one transaction.

1. The expected VM version is still current.
2. No other operation holds a conflicting claim on the VM.
3. The journal assigns the new operation a durable identity before the first host change.

During recovery, the local store exposes the relationship between a VM, its operations and the audit trail without requiring a separate database service.

Holding the transaction open until libvirt returns would delay other writers. It would still leave a gap if the process died just after a successful call. A database rollback cannot undo a host operation. The controller records intent, invokes the executor and verifies the effect before advancing the journal.

## Go and direct libvirt calls {#why-go-and-direct-libvirt-calls}

The transition from Python to Go had to preserve one rule. Only one implementation could hold write authority over a given set of VMs at any time.

Go lets the client and daemon share typed operations. A pure Go SQLite driver keeps store tests independent of native libraries. A simulated host exercises executor failures. Direct libvirt bindings give the executor a structured view of the domain, but their native dependencies require a separate test of the installed package.

## When the host and journal disagree {#what-the-tests-need-to-disagree-about}

One useful test lets the simulated host accept a change and then interrupts the final journal write. The next writer must remain blocked. Another test starts two recovery attempts together. Only one should acquire authority to proceed.

The [interrupted start exercise](/projects/clavirt/#interrupted-start) shows this discrepancy through the API. After the controller restart, reconciliation returned HTTP 200, but the original start operation stayed blocked at stage `reconcile_unknown`, and a second start was rejected with HTTP 409. A separate management API restart demonstrated that existing VM processes survived. That exercise did not measure application availability inside the guests.

## Limits of a single writer {#when-i-would-change-the-design}

Two independent copies of SQLite could each be internally consistent and still authorize incompatible starts on different hosts.

Automatic handover between sites would require a protocol for revoking the old writer’s authority, establishing the new writer’s claim and suspending unsafe operations during a partition. Even with a distributed store, the VM processes and disks would remain outside its transaction.

Two writers at one site is a solved problem: one SQLite file, one authority. The moment a second site can accept writes, the database is no longer the hard part — the protocol that revokes the old writer is. That is the boundary I am not crossing yet.
