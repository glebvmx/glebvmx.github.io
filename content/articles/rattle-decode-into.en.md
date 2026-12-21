---
topic: "rattle-rnd"
seotitle: "A 43% throughput gain in LZ4"
title: "Making an LZ4 decoder 43% faster while preserving the correctness proof"
description: "Reusing one initialized output window cut decoding time from 90 to 63 ms on a source archive. Two AnTT contracts explain why old bytes cannot change the answer."
slugid: "rattle-decode-into"
date: "2026-12-21T14:25:00Z"
lastmod: "2026-12-21T14:25:00Z"
related: ["/projects/rattle-rnd", "/articles/evaluating-llms"]
---

I knew the size of the decompressed file down to the last byte. I passed that number to the decoder so it could allocate enough memory up front. Yet each call still spent time preparing 250 MiB that it would soon overwrite. What would happen if I handed the decoder the output of the previous call?

## Two letters left over from another block

Suppose the vector still begins with `AB`. The next block starts with `00 02 00`. The high nibble of the first token says that there are no literals. The next two bytes encode a little-endian offset of two. The decoder needs to reach back two bytes. Where would they come from?

There is plenty of physical storage. The current block has produced zero bytes. The correct result is an error. Checking the offset against the length of the vector would accidentally let the previous block supply a dictionary.

The [Rattle loop](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/src/lib.rt#L288) maintains a separate cursor called `end`. Each call starts it at zero. An offset must be positive and at most `end` after the literals have been written. That rule excludes the old `AB`.

{{< rattle-window >}}

## When a copy becomes its own source

A valid block illustrates a harder case. The bytes `24 41 42 02 00 50 31 32 33 34 35` first produce two literals, again `AB`. The low nibble of token 24 gives a match length of 4 + 4 = 8. The distance is two again. This time it is valid.

Only two bytes are available at first. Copying them produces the next pair, which the following copy can read. Four repetitions produce `ABABABABAB`. The last token, 50, introduces the five literals `12345`.

Taking a single snapshot of eight bytes at the start of the match would import six stale bytes. The [small-distance path](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/src/lib.rt#L185) extends the known period instead. Distance one reduces to a fill. A short match with no overlap can take a single wide snapshot.

## Why 64 extra bytes matter

A wide store can extend past the logical end. For instance, when 16 input bytes are readable, a short literal run can use a 16-byte store. Only the declared literals enter the dictionary. Match copies can write in 32-byte chunks.

For an output of length `n`, a vector initialized to length `n + 64` avoids growth when `n + 128` fits in `usize` and allocation succeeds. The larger expression occurs in the growth calculation. A smaller window can grow as needed.

This is where `capacity` and `len` diverge. Reserving address space leaves the initialized slice at its old length. Calling `clear()` between blocks would reset that length. The [new API](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/API.md) keeps the vector length and returns the number of bytes the consumer can use.

## What AnTT proves

The [verification argument](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/VERIFICATION.md) connects the executable decoder to a mathematical model. Two conditions relate their answers.

1. The function `view` maps failure to an absent result and success to the first `n` bytes of the window. This projection equals the model's answer for the same block.
2. The predicate `fits` guarantees that a successful result of length `n` actually fits in the window.

The second condition is easy to overlook. Take a list of three elements. Asking for the first five elements and asking for the first seven can yield the same list. Equal lists alone would leave the two returned lengths in doubt.

With `fits`, each prefix has exactly the reported length. For two arbitrary initial windows the model gives a single answer. Both calls must therefore fail, or both succeed with equal lengths and equal bytes. That is the [independent lemma](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/specs/Window.antt#L236).

The tail can still contain data from an earlier call. A failed call may also have changed the window. Applications must expose only `out[..n]` after success. Secure erasure would require a separate policy.

## Where 27 milliseconds went

A single LZ4 block expanded to a 262,359,040-byte source archive. One thread on a Ryzen 9 5900X rotated through four modes. Each mode contributed 16 timed calls after warm-up. File loading and byte comparisons took place outside the timed interval.

{{< rattle-rates >}}

Median time was 90.13 ms with `decode_with_capacity` and 62.92 ms with `decode_into` on a prepared window. For a fixed output size, the ratio of those durations gives **43.24% more throughput**. Elapsed time fell by 30.2%.

A control explicitly filled the reused window with zeros inside the timer. It took 84.08 ms, or 21.16 ms more than reuse alone. Attributing all 27 ms to clearing would miss the allocator and page effects of creating a vector for every call. Transparent huge pages were enabled. This experiment did not isolate their contribution.

## Did it beat liblz4?

A separate revision, r2, introduced a fast path for one short sequence. On the familiar archive it reached 4,389 MB/s against 5,321 MB/s for liblz4 1.12.0. The independent comparison used fonts, an ELF library, pageview logs, numerical parameters, Boost headers and HTML. Each source contributed 64 MiB at three block sizes.

Two native drivers took turns processing the same 2 GiB packets. Each source and block size had 30 pairs with balanced order. The aggregate is the geometric mean of 18 median time ratios. It came to **84.18% of liblz4 throughput**, with a two-sided 95% interval of 81.52–87.12%. The [540 pairs and calculation](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/BENCHMARKS.md) are available for inspection.

Branch placement and profile-guided optimization remain plausible experiments. The pinned Rattle toolchain lacks a ready way to collect the required decoder profile. The gain from PGO is unknown.

I kept the fast path as a separate experiment. The property I wanted in the primary API survives a much smaller test. The same vector can pass from block to block while the answer for each call depends only on its input. The [short examples](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/API.md) exercise that distinction before a benchmark even starts.
