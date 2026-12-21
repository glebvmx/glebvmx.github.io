---
title: "Rattle R&D"
description: "An LZ4 block decoder in Rattle. AnTT proofs connect the optimized copy operations to a byte-by-byte model and establish independence from old buffer contents."
slugid: "rattle-rnd"
date: "2026-12-21T14:25:00Z"
lastmod: "2026-12-21T14:25:00Z"
short: "A verified LZ4 decoder that reuses initialized memory between independent blocks. The proof covers both the returned length and the decoded bytes."
weight: 5
tech: ["Rattle","AnTT","LZ4","Linux x86-64"]
repo: "https://github.com/glebvmx/rattle-rnd"
related: ["/articles/rattle-decode-into"]
---

## What the decoder accepts

The input is one raw LZ4 block. A frame reader must handle framing, checksums and block boundaries separately. The [library](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/API.md) can allocate a result, take a size hint or borrow a vector. A successful call returns the initialized prefix to consume. A failed call leaves the window available for reuse.

## Architecture

{{< rattle-path >}}

The literal run extends the dictionary before the decoder checks the match distance. The final run ends at the input boundary. An overlapping copy can read the bytes just written. See the [copy paths](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/ARCHITECTURE.md) and the [proof argument](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/VERIFICATION.md).

## Evidence and limits

The test driver varies the window length and initial contents across 4,778 inputs. It checks reuse after errors, distances up to 65,535 and compatibility with both allocating APIs. On one source archive, a reusable window raised throughput from 2,911 to 4,170 MB/s compared with a size hint. The [measurements](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/BENCHMARKS.md) also cover a separate experiment against liblz4.

The proof concerns the logical result. It does not enforce an output quota or erase unused memory. The implementation is a research project.
