---
repo: "https://github.com/glebvmx/blood-lz4"
seotitle: "LZ4 in Blood, Rust, Rattle, Go and C"
title: "How a 56-byte gap changed LZ4 decoding in Blood"
description: "A 56-byte match distance explains an eightfold speedup in Blood. See how Rust, Rattle, Go and C handled the same LZ4 blocks on a Ryzen 9 5900X."
slugid: "blood-lz4"
date: "2026-12-29T11:10:30Z"
lastmod: "2026-12-29T12:30:00Z"
related: ["/articles/rattle-decode-into", "/articles/rattle-strict-lz4"]
---

A compressed block took up 4,194 bytes and expanded to one mebibyte. Almost all the output came from a single instruction in the data stream. Copy 1,048,500 bytes from 56 bytes back. On the first published benchmark, Go decoded that block 8.86 times as fast as Blood.

The [Blood decoder](https://github.com/glebvmx/blood-lz4) started as a port of [rattle-rnd v0.1.5](https://github.com/glebvmx/rattle-rnd/tree/v0.1.5). The caller supplies a buffer and gets back the number of valid bytes. In both languages the interesting part of this block is what happens when the copy catches up with itself.

## The byte that feeds itself {#the-byte-that-feeds-itself}

A smaller example fits in ten bytes.

    13 41 01 00
    50 42 43 44 45 46

The token `13` says to copy one literal and then seven bytes from earlier output. The literal is `A`. The distance is one, so only the first byte exists when copying starts. The final sequence adds `BCDEF`.

    A → AA → AAA → …
      → AAAAAAAA
      → AAAAAAAABCDEF

A snapshot of seven bytes would pick up six bytes of old buffer contents. At distance one a single fill solves the problem. At distance 56 there is enough history to copy 32 bytes at a time. That looked promising until the processor started waiting for its own stores.

## Where the read lands {#a-faster-copy-made-json-slower}

The [first experiment](https://github.com/glebvmx/blood-lz4/blob/v0.1.0/docs/results.md) made long runs much faster but slowed a JSON block from 502 to 653 microseconds. A separate path for short matches brought it down to 110. The released decoder still took 23 times as long on the mixed Silesia sample as on a run of a single byte. The follow-up looked at what the processor actually read.

Suppose the next write starts at byte 128. The previous two 32-byte stores covered bytes 64–95 and 96–127. The next read starts at 72 and ends at 103. That read needs pieces of both stores. Move the distance to 64 and the read fits exactly into a single previous store.

In a test with a 65,536-byte match, the original Blood decoder reached 6,190 MiB/s at distance 56 and 19,617 MiB/s at 64. The [old loop](https://github.com/glebvmx/blood-lz4/blob/v0.1.1/results/v0.1.1/codegen/controls-blood.txt) already had vector loads and stores. Go's assembly decoder moved the source farther back by using a multiple of the period. Even the generic Go decoder could grow the amount of usable history by doubling the copied prefix.

The revised Blood loop turns 56 bytes of history into 112, 224, 448 and finally 896. At that point it can read almost a kilobyte behind the writes. The output repeats with exactly the same phase. On the Ryzen 9 5900X, the processor event associated with loads waiting on stores fell from 0.0374 to 0.000045 per output byte. That supports the explanation, though the counter cannot say how many cycles one instruction lost.

Forward prefix copying alone gave 7.42× in a paired experiment. The [complete v0.1.1 changes](https://github.com/glebvmx/blood-lz4/blob/v0.1.1/docs/performance.md) gave 8.31× with warm buffers. On the first call in a fresh process the speedup was only 1.50×. And a one-kibibyte block of zeroes slowed down from 28.1 to 33.6 nanoseconds. Moving the expansion code into a separate function made the call cost visible on such small blocks.

## What Rust changes in the comparison {#six-decoders-on-the-same-bytes}

The [v0.1.2 study](https://github.com/glebvmx/blood-lz4/blob/v0.1.2/docs/rust.md) added Rust with [lz4_flex 1.0.1](https://github.com/glebvmx/blood-lz4/blob/v0.1.2/bench/rust/main.rs). The crate forbids unsafe Rust. It also expands long overlapping matches by doubling the copied prefix when the distance is at least 16 bytes. On the original repetitive block, Blood reached 54,911 MiB/s and Rust 53,875. A separate paired comparison could not establish a winner. Go reached 94,926 in the five-language comparison.

That threshold of 16 deserves a closer look. With a single 65,536-byte match, [moving the source one byte farther back](https://github.com/glebvmx/blood-lz4/blob/v0.1.2/results/v0.1.2/offsets/summary.csv) changed the median for Rust from 1,853 MiB/s at distance 15 to 73,172 at 16. The shorter distance takes a byte loop. Both inputs are synthetic, and the slower case had a wide spread. A block with thousands of short matches does very different work.

The Silesia sample combines windows from twelve files into one block. It has 53,171 sequences. Less than 0.3% of its matches overlap. For the remaining matches, reading lengths, checking bounds and handling short copies matter.

{{< blood-rates >}}

Across 48 blocks, the individual 95% intervals for paired runs favored Rust on 21 and Blood on 17. The remaining ten included parity. There was no adjustment for multiple comparisons. At one mebibyte Rust led on logs and Silesia. Blood led on JSON. These are measurements of specific libraries and compiler builds.

## What the clocks leave out {#what-the-checks-establish}

Each of the seven configurations ran in 30 fresh processes per block, pinned to one logical CPU. The timed loop reused a buffer and accumulated a checksum. File reads, startup and warmup stayed outside it. Other work on the same host changed even the scores of identical executables, so the [raw measurements](https://github.com/glebvmx/blood-lz4/tree/v0.1.2/results/v0.1.2) include separate pairs with randomized order.

Blood and Rattle also have a Strict mode that checks the final literal run and the position of the last match. Rust agreed with Blood Normal on all 2,423 test inputs, including rejection decisions. That leaves a practical question for anyone choosing a decoder. How many of the blocks in the service look like a single long match, and how many look like those 53,171 sequences? The [reproduction guide](https://github.com/glebvmx/blood-lz4/blob/v0.1.2/docs/rust-method.md) describes how to run the same comparison.
