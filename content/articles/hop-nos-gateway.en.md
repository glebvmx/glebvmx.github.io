---
topic: "hop-nos"
seotitle: "The HOP NOS gateway"
title: "HOP NOS architecture and network policy management"
description: "Linux packet forwarding, configuration changes, boot slots and fallback on an x86-64 gateway. Project status is Alpha."
slugid: "hop-nos-gateway"
date: "2026-12-21T15:02:00Z"
lastmod: "2026-12-21T15:02:00Z"
related: ["/projects/hop-nos","/articles/clavirt-vm-lifecycle"]
---

HOP NOS is a Linux network operating system for x86-64 gateways. The operating system handles boot, console access and persistent configuration. HOP SDN Core manages network services and IPv4 policy. Linux forwards the packets.

## System startup

The Go process `hop-init` runs as PID 1. It mounts filesystems, attaches the persistent DATA partition, opens the console and supervises the network service. Operators can use a local console or SSH. Configuration and logs live separately from the system image.

The [component diagram](/projects/hop-nos/#architecture) shows how the console, network service and kernel interact. Each system image pins a compatible HOP SDN Core version.

## Network functions

| Component | Function |
| --- | --- |
| WAN | Configure uplinks and obtain addresses and routes over DHCP |
| LAN and VLAN | Separate network segments and assign addresses and DNS settings to clients |
| LTE | Connect supported modems over MBIM |
| DNS | Accept client queries and forward requests to configured resolvers |
| IPv4 policy | Configure routing rules, tables and packet filters |

## Packet forwarding

The network service derives rules from the active configuration and updates kernel state over Netlink. After a route change it reads back the routing tables to detect differences between policy and kernel state.

{{< flow "Packet forwarding" "LAN ingress" "Linux · filtering and routing" "WAN egress" "This example uses a direct uplink. The destination and active policy determine the outgoing interface." >}}

## Configuration changes

A policy trial retains the previous configuration. Before confirmation the operator checks routes and connectivity from a client. Expiry of the confirmation window restores the previous policy.

{{< flow "Network policy trial" "Validate candidate" "Apply temporarily" "Confirm or revert" "The journal records the outcome. After a lost connection the operator checks the active configuration." >}}

Lab scenarios covered cancellation, SSH disconnection, timeout and recovery after network service failure. Changing the remote management profile requires a separate test.

## Boot and updates

The system has two boot slots. The installer writes the new image into the standby slot. During a trial boot, `slot` identifies the running image and `confirmed` identifies the last confirmed image.

{{< flow "Boot slot transition" "A · confirmed image" "B · trial boot" "Confirm B or return to A" "If B remains unconfirmed, the next normal boot selects A. The DATA partition persists separately." >}}

## Diagnostics and Alpha limitations

The `show diag` command displays boot and network service state. The commands `show network`, `show dns` and `show data` inspect individual subsystems. Connectivity requires a client test on the relevant segment. Local service status alone cannot establish end-to-end reachability.

Modem support depends on the device and driver version. Recovery from interrupted writes and remote management changes require separate qualification.
