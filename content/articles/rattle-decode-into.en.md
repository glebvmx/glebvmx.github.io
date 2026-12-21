---
topic: "rattle-rnd"
seotitle: "LZ4 output buffer reuse"
title: "Output buffer reuse in the Rattle LZ4 decoder"
description: "The decode_into API, buffer sizing and the AnTT proof that previous output bytes cannot affect the result of a new block."
slugid: "rattle-decode-into"
date: "2026-12-21T14:25:00Z"
lastmod: "2026-12-21T15:02:00Z"
related: ["/projects/rattle-rnd", "/articles/evaluating-llms"]
---

`decode_into` writes one LZ4 block to a caller-owned vector. If the initialized length is sufficient, the decoder can reuse the vector without allocating or clearing memory between calls.

## Decoder interfaces

The [library](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/API.md) accepts independent raw blocks without an external dictionary. The caller supplies the block boundaries.

- `decode(block)` estimates the output size and allocates a new vector.
- `decode_with_capacity(block, n)` allocates a vector using the size hint `n`.
- `decode_into(block, &mut out)` borrows an initialized vector and returns the output length.

On `Some(n)`, consume only `out[..n]`. The tail may contain bytes from a previous call. A failed call can change the vector. The same vector can be passed to the next call.

## Offset validation {#two-letters-left-over-from-another-block}

The [decoder](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/src/lib.rt#L288) resets the write cursor `end` to zero for each block. After the literals, the dictionary is `out[..end]`. A match requires `1 ≤ offset ≤ end`.

Suppose the previous block wrote `AB`. The new block starts with `00 02 00`. Token `00` supplies no literals. The next two bytes encode an offset of 2. With `end = 0`, this exceeds the dictionary length and the decoder returns `None`.

{{< rattle-window >}}

## Overlapping copies {#when-a-copy-becomes-its-own-source}

For input `24 41 42 02 00 50 31 32 33 34 35`, token `24` specifies two literals and an eight-byte match. With an offset of two, each pair becomes a source for the next pair.

| Operation | Contents of `out[..end]` |
| --- | --- |
| Write literals | `AB` |
| Copy eight bytes at offset 2 | `ABABABABAB` |
| Append the five final literals | `ABABABABAB12345` |

Reading all eight source bytes at once would include six bytes outside the dictionary. The [small-offset implementation](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/src/lib.rt#L185) repeats the existing pattern. Offset one uses a single-byte fill.

## Buffer sizing {#why-64-extra-bytes-matter}

For an output of length `n`, an initialized length of `n + 64` avoids growth when `n + 128` fits in `usize` and allocation succeeds. The growth calculation checks the larger expression. The decoder can extend a smaller vector.

The extra 64 bytes allow wide writes beyond the logical end. With at least 16 readable input bytes, the decoder can copy a short literal run using a 16-byte store. Only the declared length advances `end`. Match copies can use 32-byte stores.

Reserving capacity leaves the initialized length unchanged. Calling `clear()` between blocks resets that length to zero.

## AnTT contracts {#what-antt-proves}

The [verification](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/VERIFICATION.md) relates each returning call to a mathematical model through two postconditions.

1. `view` maps failure to an absent result and success to the first `n` output bytes. Its value equals the model result for the block.
2. `fits` ensures that a successful length `n` is within the initialized output vector.

Taking five or seven elements of a three-element list can produce identical lists. With `fits`, each prefix has exactly the reported length. Equality of the prefixes therefore implies equality of the lengths.

The [independent lemma](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/specs/Window.antt#L236) establishes that two calls on the same input with arbitrary initial vectors either both fail or return the same length and identical bytes within that length.

## Measurement procedure

One Ryzen 9 5900X core decoded a single block containing a 262,359,040-byte source archive. Four modes rotated across rounds. Each mode provided 16 samples after warm-up. File access and output comparison were outside the timed interval.

## Single-block results {#where-27-milliseconds-went}

{{< rattle-rates >}}

Median time was 90.13 ms with `decode_with_capacity` and 62.92 ms with `decode_into` on a prepared vector. On this archive the elapsed time decreased by 30.2% and throughput increased by 43.24%.

Including an explicit zero fill of the reusable vector in the timed interval gave a median of 84.08 ms, an increase of 21.16 ms over reuse alone. Allocator and memory page effects also contribute to the difference between allocation and reuse.

## Comparison with liblz4 {#did-it-beat-liblz4}

A separate experimental revision, r2, added a short sequence path. It reached 4,389 MB/s on the same archive. liblz4 1.12.0 reached 5,321 MB/s.

The independent comparison used fonts, an ELF library, pageview logs, numerical parameters, Boost headers and HTML. Each source provided 64 MiB of data partitioned into 4 KiB, 64 KiB and 1 MiB blocks.

Two drivers processed identical 2 GiB packets in balanced order. Each source and block size contributed 30 pairs. The geometric mean of 18 median ratios of liblz4 time to r2 time was 84.18% with a 95% confidence interval of 81.52–87.12%. The [data and method](https://github.com/glebvmx/rattle-rnd/blob/bdf0f0e1e8771e81b3d2ba42aa0e0bcd395edd6e/docs/BENCHMARKS.md) cover all 540 pairs.

## Limitations

The decoder does not enforce an output limit or erase unused memory. The proof covers failure or the returned length and prefix on success. The comparison with liblz4 applies to the r2 experiment. Neither driver used profile-guided optimization.
