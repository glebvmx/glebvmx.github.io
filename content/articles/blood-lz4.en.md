---
repo: "https://github.com/glebvmx/blood-lz4"
seotitle: "LZ4 in Blood, Rattle, Go and C"
title: "Why did Blood decode one LZ4 block 23 times faster than another?"
description: "Blood beat Rattle on a long run of one byte, then fell 38% behind on a Silesia sample. Two changes to the copy loop explain how the input shapes the result."
slugid: "blood-lz4"
date: "2026-12-29T11:10:30Z"
lastmod: "2026-12-29T11:10:30Z"
related: ["/articles/rattle-decode-into", "/articles/rattle-strict-lz4"]
---

It took 16 microseconds to decode one mebibyte. Another block of exactly the same output size took 382 microseconds. Both went through the same function on the same CPU. The first block was almost entirely the letter `M`.

The [Blood port](https://github.com/glebvmx/blood-lz4) started with the independent decoder in [rattle-rnd v0.1.5](https://github.com/glebvmx/rattle-rnd/tree/v0.1.5). Both versions take an output buffer that the caller can reuse. The Blood version gets a slice with a hard limit. A match that would cross the end of that slice must fail, even if there is more memory in the underlying allocation.

## The byte that feeds itself

Consider this ten-byte LZ4 block.

    13 41 01 00
    50 42 43 44 45 46

The first token, `13` in hex, says to copy one literal and then seven bytes from earlier output. The literal is `A`. The offset is one. When copying starts, only the first `A` exists. The next six become available as the decoder writes them. The final sequence adds `BCDEF`.

    A → AA → AAA → …
      → AAAAAAAA
      → AAAAAAAABCDEF

A snapshot of seven bytes taken at the start would include six bytes of old buffer contents. A forward loop gives the right answer, but every step depends on the preceding store. The first Blood version took 1,488 microseconds on the long run of `M` followed by five final literals.

At distance one the decoder can read the byte once and fill the entire range. Clang lowered that operation to `memset`. For a repeating pair such as `AB`, copying the pair produces `ABAB`. Copying those four produces eight. After this pair has grown to 32 bytes, the decoder can copy 16 pairs per vector load. The decoder handles the tail inside the supplied slice.

## A faster copy made JSON slower

The first change cut the long run to 13.5 microseconds. On a one-mebibyte JSON block the median went the other way, from 502 to 653 microseconds. Checking how to expand a match costs time even when the match is short.

A [second change](https://github.com/glebvmx/blood-lz4/blob/81316b54385d2786372744dbd80153f3470ce0d7/src/block.blood#L65-L90) handles a common case early. If the match fits inside the available history without overlap, the decoder can take a snapshot. It checks for 17 input bytes after the token and 46 bytes of output space before trying this path. Up to 14 literals and a 32-byte store fit in that window. Only the actual decoded bytes count towards the next match. The caller can use the returned prefix and must treat the rest of the slice as scratch.

JSON fell to 110 microseconds. The long run rose to 16.4. A 64-byte JSON sample went from 7.35 to 13.12 nanoseconds compared with the original loop. That tiny block contains only literals and skips the shortcut. The unchanged control decoders also slowed down on it. The measurements cannot pin that regression on a particular branch.

## Six decoders on the same bytes

For the mixed input, each of the 12 Silesia files contributed a window to one block. Every decoder received the same compressed bytes. The rate counts the size of the decoded data.

{{< blood-rates >}}

Rattle can check two short sequences together. Blood checks one at a time and falls back to the general parser for other matches. That difference is worth profiling. The run had no hardware branch or cache counters to establish how much of the gap it explains.

Strict checks the last match and the length of the final literal sequence. Both modes share the copy loop. On Silesia their medians differed by less than 1%. Other builds were running on the Ryzen 9 5900X, so that difference says little about the cost of Strict.

## What the checks establish

Blood's compiler proved 24 arithmetic and bounds checks in `decode_into` and left 11 for runtime. Those counts say nothing about whether the seventh copied byte is the right one. The [differential tests](https://github.com/glebvmx/blood-lz4/tree/81316b54385d2786372744dbd80153f3470ce0d7/cmd/check) compared acceptance and output against Rattle on 1,271 cases. Guard bytes and AddressSanitizer checked writes at the edges. Go and liblz4 also served as controls for valid blocks. Their rejection policies differ on some malformed inputs.

The [measurement history](https://github.com/glebvmx/blood-lz4/blob/81316b54385d2786372744dbd80153f3470ce0d7/docs/results.md) covers 48 blocks, six configurations and three revisions. Each combination ran in 20 separate processes pinned to one logical CPU. Timing began after loading the inputs and warming the decoder. Each batch accumulated a checksum. The buffers were reused, so these are cached block rates.

For a service that decodes logs, the closer starting point is the log sample. Blood reached 2,570 MiB/s there, against 3,775 for Rattle, 5,502 for Go and 4,875 for C. Before budgeting CPU time, [repeat the comparison](https://github.com/glebvmx/blood-lz4/blob/81316b54385d2786372744dbd80153f3470ce0d7/docs/benchmark.md) with blocks from the service. Even their distribution of match distances matters.
