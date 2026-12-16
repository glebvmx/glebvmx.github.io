---
topic: "clavirt"
seotitle: "Why I Built a Virtual Infrastructure Control Plane"
title: "Why I Built My Own Virtual Infrastructure Control Plane"
description: "I built CLAVIRT to decide when a plan to change a VM has gone stale and what evidence I need before resuming an interrupted operation."
slugid: "virtual-infrastructure-control-plane"
date: "2026-12-16T15:47:00Z"
lastmod: "2026-12-16T16:15:10Z"
related: ["/projects/clavirt","/articles/recoverable-vm-operations"]
---

## What I wanted to control

An existing virtualization platform saves me a considerable amount of work. Its maintainers have already worked out how VM management, storage and backups fit together. Building [CLAVIRT](/projects/clavirt/) meant taking responsibility for keeping those pieces working together through upgrades and restores.

For my own infrastructure, I wanted to set two rules myself.

1. **When a plan expires.** If I change a VM from the command line after reviewing a Terraform plan, I want to see the difference and reassess the plan before applying it.
2. **When an operation can resume.** If the daemon restarts halfway through a migration, I need a record of the steps that completed. I can then check that record against the host before deciding what to do next.

KVM and QEMU run the guests. I use libvirt to interact with the hypervisor. In CLAVIRT I implemented the checks that every client goes through before changing a VM and the rules for recovering an interrupted operation.

## The second client changes the problem

Suppose I prepare a plan to change a VM’s disks. Five minutes later the guest is still running, but another operator may have attached a volume in the meantime. A power state check will pass. Even if I acquire a lock now, it tells me nothing about what changed in those five minutes.

## Where I put authority

I could have given each client a lock and a set of checks. That would leave my CLI, automation and recovery tooling responsible for implementing the same rules. A new client could easily get the order wrong.

I kept Ansible responsible for preparing the host. I moved VM lifecycle decisions behind an HTTP API. The Terraform provider and CLI can differ in how they present a plan, but neither gets to decide that a stale version is close enough. The server checks project permissions and the expected version against its own records.

For example, imagine a plan prepared against revision 12. A separate operation changes the disk attachment and advances the record to 13. Retrying the plan with 13 substituted into the request would defeat the check. I want to read the difference and decide whether the plan remains valid.

## A narrow transaction

There are three facts I need to keep together when accepting a change.

1. The version I checked is still current.
2. No conflicting operation already has authority over the VM.
3. The operation I am about to execute has a durable identity.

The local SQLite journal gives me a transaction boundary for admission. I can also inspect the relationship between a VM, its operations and the audit history during recovery. I avoided adding a separate database service to the list of things that must work before I can inspect a broken host.

The boundary ends at the database. A call to libvirt may take longer than the client’s deadline. Holding a SQL transaction open until that call returns would tie up the writer and still leave a gap if the process died after the call succeeded. I record the intent, perform the external work and verify the result before advancing the record.

## Why Go and direct libvirt calls

The control plane evolved from a Python implementation toward a Go runtime. The part I wanted to preserve through that transition was the contract between the API and the host. A change of language should never give two backends permission to control the same live inventory.

Go gives the client and daemon typed descriptions of operations. I can test the executor against a substitute host and test the native boundary separately. A pure Go SQLite driver simplifies the store tests. Direct libvirt bindings let me inspect a domain through a structured API. They also bring a native library dependency into the host build, so I test the packaged runtime separately from the store.

## What the tests need to disagree about

A test that always makes the journal and the simulated host agree misses the hardest cases. I want a test where the host accepts a change but the journal commit fails. The useful assertion is that the next writer remains blocked. Another test submits two recovery attempts together. Only one should acquire the right to proceed.

I use a different check for the physical environment. During a management API restart I verified that the existing VM processes survived. That exercise tested separation of the control and execution paths. It could not tell me whether the application inside each guest was healthy.

## When I would change the design

SQLite fits while I can insist on one writer and stop to establish ownership during handover. A second API process with its own copy of the database would make a poor availability strategy. Each copy could be perfectly consistent and still authorize incompatible changes.

If I needed independent sites to take over automatically, I would first specify how the old writer loses authority, what evidence the new writer must obtain and which operations must stop during a partition. Only then could I judge whether a distributed database solved the problem. The VM and its disks would still sit outside that database transaction.
