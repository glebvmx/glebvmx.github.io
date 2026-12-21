---
repo: "https://github.com/glebvmx/rattle-rnd"
seotitle: "Rattle and LZ4 — One Buffer for Many Blocks"
title: "An LZ4 Decoder in Rattle — One Buffer for Many Blocks"
description: "Two bytes from the previous block are still in memory. Can they leak into the next result? A look at decode_into, its AnTT proof and timings on a Ryzen 9 5900X."
slugid: "rattle-decode-into"
date: "2026-12-21T17:34:00Z"
lastmod: "2026-12-21T17:34:00Z"
related: ["/articles/evaluating-llms", "/engineering"]
---

When I wrote an [LZ4 decoder](https://github.com/glebvmx/rattle-rnd/releases/tag/v0.1.0) in [Rattle](https://github.com/anthropics/rattle), I wanted to know how much time went into preparing memory. On one archive I cut the decode time from 90 to 63 ms by leaving everything the previous call had written in the buffer. Two letters are enough to show why that works.

## Two letters left over from another block

The block `20 41 42` decodes to `AB`. Its first byte tells the decoder to copy the next two bytes literally. The same buffer is now ready for another independent block.

{{< rattle-window >}}

Suppose the new block starts with `00 02 00`. The decoder has no literals to copy directly from the input. The first instruction asks the decoder to go back two bytes and copy a sequence from there. Where could those two bytes come from?

[At the start of each call](https://github.com/glebvmx/rattle-rnd/blob/v0.1.0/src/lib.rt#L288-L310), the count of bytes written, `end`, is zero. The decoder accepts offsets from 1 through `end`. An offset of 2 is out of range, so the function returns `None`. The buffer length never enters this check.

## When a copy becomes its own source

This time the same letters arrive as part of the new block. In `24 41 42 02 00 50 31 32 33 34 35`, the first byte specifies two literals and an eight-byte match.

1. The decoder writes `AB`. Now `end = 2`, so an offset of 2 is valid.
2. Copying the first pair gives `ABAB`. The newly written bytes become a source for the next pair. Three more pairs give `ABABABABAB`.
3. The token `50` introduces the last five literals. The result is `ABABABABAB12345`.

The [repeat function](https://github.com/glebvmx/rattle-rnd/blob/v0.1.0/src/lib.rt#L185-L212) actually copies 32 bytes at a time. The first read can pick up old data. Only the first two bytes of that copy, `AB`, count at this point. The buffer now starts with four valid bytes. The next write starts immediately after them, overwriting the surplus. The valid prefix grows from two bytes to four and then to eight. Two more bytes complete the match.

## What AnTT proves

AnTT checks [two postconditions](https://github.com/glebvmx/rattle-rnd/blob/v0.1.0/docs/VERIFICATION.md) on `decode_into` for any initialized buffer. The first compares the result with a reference model of the block. On success it compares the first `n` bytes. On failure the decoder and the model must both reject the block. The second guarantees that the buffer actually contains at least `n` bytes on success.

Why the second condition? Given a list of three elements, taking the first five or the first seven yields the same list. Equality of the lists alone says too little about the reported lengths.

Together these conditions give the [independence lemma](https://github.com/glebvmx/rattle-rnd/blob/v0.1.0/specs/Window.antt#L236). For the same block and any two initialized buffers, two calls that return either both fail or produce identical lengths and output bytes. The contents beyond the result can differ.

## Reusing the buffer

The [library](https://github.com/glebvmx/rattle-rnd/blob/v0.1.0/docs/API.md) takes one independent LZ4 block at a time with no external dictionary. The caller supplies the block boundaries. A file in LZ4 Frame format needs a frame reader first.

- On `Some(n)`, consume or copy only `out[..n]` before the next call.
- On `None`, discard the output. The decoder may have changed part of the buffer. The buffer itself is ready for reuse.
- Keep the vector length between calls. Calling `clear()` resets it, and reserving capacity alone leaves the bytes uninitialized.

For an output of `n` bytes, initializing `n + 64` bytes up front avoids growth if `n + 128` fits in `usize` and memory is available. The extra space accommodates wide writes that can extend past the logical end of the result. A smaller buffer can grow. The decoder has no built-in output limit.

## Where 27 milliseconds went

In the [v0.1.0 measurements](https://github.com/glebvmx/rattle-rnd/blob/v0.1.0/docs/BENCHMARKS.md), a single block decoded to a source archive of 262,359,040 bytes. Four modes rotated each round on one Ryzen 9 5900X core. After warm-up, 16 timings remained per mode. File reads and byte comparisons ran outside the timer.

{{< rattle-rates >}}

With a size hint, `decode_with_capacity` allocated a new vector on each call. The median decode time was 90.13 ms. With a prepared buffer, `decode_into` took 62.92 ms. On this archive that meant **30.2% less time** and **43.24% more throughput**.

How much time did zeroing add? Including a zero fill of the prepared buffer in the timed region brought the median to 84.08 ms, a difference of 21.16 ms. The comparison with a fresh vector also includes allocator and memory page effects.

## Comparison with liblz4

A separate experiment compared r2, a decoder optimized for short sequences, with liblz4 1.12.0. The r2 changes are absent from v0.1.0. Six data sources and three block sizes yielded 18 groups of 30 paired runs. The median throughput ratio favored liblz4 in every group.

Across [540 pairs](https://github.com/glebvmx/rattle-rnd/blob/v0.1.0/docs/measurements/pairs.csv), the geometric mean of the group medians put r2 at **84.18%** of liblz4 throughput. The 95% bootstrap interval ran from 81.52% to 87.12%.

For a stream of independent blocks, I would keep one buffer in the caller and pass only `out[..n]` downstream. The decoder returns the length `n` and the caller forms the slice. If the consumer needs the result beyond the next call, I would time the extra copy separately. The 62.92 ms figure excludes that cost.
