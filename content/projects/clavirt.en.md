---
title: "CLAVIRT"
description: "CLAVIRT is a virtual infrastructure platform in development around KVM, QEMU, libvirt and Go."
slugid: "clavirt"
date: "2026-12-16"
lastmod: "2026-12-16"
short: "A virtual infrastructure platform focused on predictable VM lifecycle management, migration and recovery."
weight: 4
tech: ["KVM","QEMU","libvirt","Go"]
related: ["/engineering"]
---

## Resilient by Design

A migration can be interrupted after the destination has started preparing a virtual machine. Which host owns it now? Can an operator retry the operation safely? These questions guide the design of lifecycle management in CLAVIRT.

## Operational focus

The scope includes infrastructure automation, backup, recovery and migration. The design goal is to keep control of VM state predictable when an operation fails partway through.
