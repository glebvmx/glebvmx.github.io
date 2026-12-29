---
repo: "https://github.com/glebvmx/rattle-rnd"
seotitle: "LZ4 in Rattle and Store-to-Load Forwarding"
title: "9.7× Faster LZ4 Decoding in Rattle: Store-to-Load Forwarding, CPU Counters and Formal Verification"
description: "A 32-byte load needed parts of two recent stores. Moving it farther back cut decode time from 156 to 16 microseconds on a 1 MiB block of repeated log lines."
slugid: "rattle-lz4-forwarding"
date: "2026-12-29T15:45:27Z"
lastmod: "2026-12-29T15:45:27Z"
related: ["/articles/blood-lz4", "/articles/rattle-decode-into", "/articles/rattle-strict-lz4"]
---

Rattle’s LZ4 decoder used to take about 156 microseconds to decompress a 1 MiB block filled with copies of this log line.

    INFO queue=dispatch event=task-enqueued priority=normal

The line is 56 bytes long, including the newline. It takes nearly 19,000 repetitions to fill exactly 1 MiB of output. [Version 0.1.6](https://github.com/glebvmx/rattle-rnd/releases/tag/v0.1.6) takes about 16 microseconds to decode the same block.

The two inner loops look almost identical in a disassembler. Both issue two 32-byte loads and two 32-byte stores per iteration. The instruction count per output byte changed by less than a tenth of a percent. Where did the **9.7× speedup** come from?

A 32-byte load crossed a store boundary by eight bytes. Moving the load farther back meant proving that the decoder would pick the letter `t` from the right word.

## One match does almost all the work

LZ4 has two ways to tell a decoder what bytes to produce next. A literal run carries the bytes themselves. A match gives the decoder a length and a distance back into the output. Each byte the decoder writes immediately becomes available to the rest of the match.

Suppose the output so far is `abc`. A match of length eight at distance three appends `abcabcab`. Only three of those eight bytes are available when the match begins. A bytewise decoder can count back three positions from the growing end of the output on every step. That's how overlapping matches work.

The [test block](https://github.com/glebvmx/blood-lz4/blob/a67d63c8ddcc3800ba5642ac06f1a2a0830063f7/results/v0.1.1/shape/shape.csv) occupies 4,194 compressed bytes. Three numbers account for the entire output.

           56  initial literals, including the newline
    1,048,500  bytes from one match at distance 56
           20  final literals
    ─────────
    1,048,576  output bytes

A faster token parser would make little difference here. The decoder reads one distance and spends almost all its time copying.

## Where perf pointed

The first clue came from [an investigation of Blood LZ4](https://github.com/glebvmx/blood-lz4/blob/a67d63c8ddcc3800ba5642ac06f1a2a0830063f7/docs/performance.md). Changing the way Blood copied matches had yielded an 8.31× speedup. The comparison also turned up something peculiar in Rattle. A single store instruction accounted for 45.3% of its cycle samples.

A second `perf record` run on a Ryzen 9 5900X profiled the original Rattle v0.1.5 binary. These [four instructions from objdump](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/raw/asm/base-decode_into.txt#L675-L678) show the copy loop, with the encoding bytes omitted and the addressing syntax shortened.

    161d7  vmovups ymm0, [rcx+rdx]
    161dc  vmovups [r9+rdx], ymm0
    161e2  vmovups ymm0, [rcx+rdx+0x20]
    161e8  vmovups [r9+rdx+0x20], ymm0

Of [919 samples](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/raw/pmu-base/stacks/leaf-offsets.csv), 385 landed on the first store and 412 on the second. Together they accounted for 86.7%. A sampled instruction address can skid past the instruction that triggered the event, so those counts alone can’t tell how much time the stores took. The next load gives a clue.

Let `P` be the address of the next output byte. Once the loop is running steadily, the two most recent stores have written 32 bytes each immediately to the left of `P`. The next load starts 56 bytes behind `P`.

{{< rattle-forwarding "lanes" >}}

To fill one register, the CPU needs the last 24 bytes of the first store and the first eight bytes of the second.

A CPU can supply data to a load directly from a pending store in its store buffer. This is **store-to-load forwarding**. A load that needs parts of two recent stores can miss that fast path. A delay here is especially expensive. The next store depends on the loaded bytes, and another load will soon need the bytes from that store.

## An eight-byte experiment

The hypothesis makes a prediction. At distance 64 the same load would line up exactly with one previous store. If the boundaries matter, a long copy should run noticeably faster.

The experiment covered distances 1 through 128 at five match lengths. These [three points from the baseline](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/report/offsets.csv) show how much a few bytes can matter. Throughput includes the 128 bytes of history and five final literals in each block.

| Distance | 16-byte match | 65,536-byte match |
| --- | --- | --- |
| 56 | 10,302 MiB/s | 6,302 MiB/s |
| 64 | 10,239 MiB/s | 24,373 MiB/s |
| 65 | 10,495 MiB/s | 11,747 MiB/s |

For a short match, 56 and 64 are practically tied. For a long one, distance 64 is **3.87× faster**. Move one more byte and throughput falls by more than half.

The compressed block still says 56. Changing that field to 64 would change the text. How far back can the decoder move the load and still get the same bytes?

## Growing the distance

Once the decoder has written two identical lines, it can read the next line from either of them. A distance of 56 points to the preceding line. A distance of 112 points two lines back. Both land on the same letter.

[Blood](https://github.com/glebvmx/blood-lz4/blob/a67d63c8ddcc3800ba5642ac06f1a2a0830063f7/src/block.blood) grows the initialized prefix by copying between disjoint regions. [Rattle](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/src/lib.rt#L187-L213) already had a primitive called `lane` that reads 32 bytes into a temporary array before writing all 32 to the destination. The new loop keeps that operation and tracks how many bytes of each store can safely count toward the match.

Initially, `back` is the distance encoded in the block. After each store the cursor advances by `min(back, 32)` bytes. At distance three, for instance, only the first three bytes of the first store are guaranteed to be correct. The next store starts immediately after those three bytes.

Let `base` be the start of the original line and `pos` the current cursor. Once the available span holds two full copies of length `back`, the decoder can double the distance. The test in the code is `pos - base >= back * 2`.

| Match bytes copied | Bytes including the first 56 | New distance |
| --- | --- | --- |
| 0 | 56 | 56 |
| 64 | 120 | 112 |
| 192 | 248 | 224 |
| 416 | 472 | 448 |
| 864 | 920 | 896 |

After 27 stores of 32 bytes each, the decoder can read 896 bytes behind the cursor. That distance works for the rest of the match. The [bulk loop](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/raw/asm/final-expand.txt#L443-L449) still makes two 32-byte transfers per iteration.

The loop stops doubling as soon as the distance reaches or exceeds 512. Why not set `back = 512` as soon as there’s enough history?

## A tale of two t's

After 864 match bytes, the next byte is at zero-based position `864 mod 56 = 24` in the line. It’s the `t` at the end of `event`. Going back 896 bytes lands exactly 16 lines earlier, at the same position.

Now try 512. The remainder of 512 divided by 56 is eight. The load starts eight positions earlier, at the `t` in `dispatch`.

    back = 896    t=task-enqueued …
    back = 512    tch event=task-e…

The first byte happens to be right. The second should be `=`, but the decoder gets `c`. Both loads are comfortably inside the buffer. A bounds check would let either one through.

The AnTT proof assistant checks the Rattle implementation against a formal model. The new `widen` loop shares an invariant called [Period](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/proofs/Invariants.antt#L32-L44) with the original loop in `expand`. Let `start` be the start of the match, `pos` the current cursor and `d` the original distance. The proof tracks the correctness of the prefix so far and two facts about the next load.

- **The source starts inside the periodic region.** The inequality `start + back ≤ pos + d` implies `pos − back ≥ start − d`. The load can’t reach back into unrelated data that precedes the original line.
- **The position within the line is preserved.** There is a natural number `m` such that `back = m × d`. Doubling the distance gives a new multiplier, `m + m`. No such multiplier exists for 512 on this input.

The [proof of the loop step](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/proofs/Lz4.antt#L222-L265) connects each physical store to the bytes that count toward the logical output. The last bulk iteration may write 64 bytes with just one left to produce. The existing 64 bytes of slack cover that case. On success `decode_into` returns a length `n`. Only the first `n` bytes of the window belong to the result.

The proof covers the bytes and the bounds. A separate experiment checked memory reuse. With an initialized window of at least `n + 64` bytes and `n + 128` representable as a `usize`, none of the [allocator or buffer growth breakpoints](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/raw/allocation/final.csv) fired on any of the 48 blocks. A smaller window can grow.

AnTT checks agreement with the model, including rejection. The model itself can be wrong. A differential test checked 21,537 valid blocks against liblz4. An independent bytewise decoder supplied the expected results for malformed blocks. Normal and Strict share the copy routine but differ in the rules they enforce at the end of a block. The [test corpus](https://github.com/glebvmx/rattle-rnd/tree/v0.1.6/docs/measurements/v016/tests) covered 101,675 blocks per policy, including 100,000 seeded fuzz cases.

## More instructions per cycle

With the new loop, the long-match sweep gave 80,600 MiB/s at distance 56 and 83,412 MiB/s at distance 64. The advantage shrank to 3.5%. Distance 65 still came in at 47,971 MiB/s. The dip at 56 had nearly disappeared, but the curve was far from flat.

{{< rattle-forwarding "sweep" >}}

What happened inside the CPU on the original 1 MiB block? Separate [perf stat runs](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/report/pmu.csv) counted user-space events. The byte counts used for normalization include the warmup.

| Ryzen 9 5900X, Normal | v0.1.5 | v0.1.6 |
| --- | --- | --- |
| Cycles per output byte | 0.67127 | 0.08018 |
| Instructions per byte | 0.14553 | 0.14539 |
| Instructions per cycle | 0.217 | 1.813 |
| STLI Other per byte | 0.10823 | 0.00363 |
| Cache misses per byte | 0.00052 | 0.00092 |

Dividing 0.67127 by 0.08018 gives 8.37. That's the reduction factor for cycles per byte in the counter runs. The 9.7× in the headline comes from a separate series of paired wall-clock timings.

The instruction count per byte barely moved. Cache misses actually went up a little. Meanwhile, the rate of the Zen 3 event `ls_bad_status2.stli_other:u` fell by a factor of almost 30.

This event is a proxy for interactions between stores and loads. It can’t reveal exactly how many forwards failed or how many cycles they cost. Three observations support the forwarding hypothesis. The load spans two stores in the machine code. Moving it eight bytes changes throughput in the predicted direction. Moving it farther back brings the event rate down sharply.

## The day the decoder beat itself

The most puzzling result came from a block that never entered the new loop. On a 16 MiB literal-only block in Strict mode, the candidate ran at 0.918× the speed of the baseline. The limit for any individual regression was 5%.

A control experiment put the same v0.1.5 executable on both sides of the comparison. Across the largest blocks the median ratios ranged from **0.752× to 1.859×**. In [one control pair](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/raw/pilot-aa-16m-normal/raw.csv#L212), independent calibration gave one process three warmups and four timed decodes. The other got six warmups and 27 timed decodes.

With four warmups and 16 timed decodes on each side for every 16 MiB block, the control medians narrowed to 0.990–1.004×. Host load also changed, so the effect of calibration alone is hard to isolate. The archive includes [both failed experiments](https://github.com/glebvmx/rattle-rnd/tree/v0.1.6/docs/measurements/v016/diagnostics). A fresh run covered the full matrix under the revised protocol. Smaller blocks retained the 8 ms calibration target.

The regression checks influenced the code as well. The first attempt sped up the repetitive case by 6.25× but lost 10.5% on JSON. Later variants moved the choice of copy path out of the code that parses two short sequences at once. Another version copied exactly to the end of each match and handled the tail one byte at a time. It managed 9.34× on the repetitive block and lost 8.5% on 4 KiB of random data.

The released decoder widens the distance for matches of at least 256 bytes at distances 2 through 127. At distance one, it fills the output with a single repeated byte.

## Where the 9.7× comes from

Each timed run decoded an independent block into a reusable buffer after warmup on a Ryzen 9 5900X. Process startup, file I/O, the initial allocation and output verification were outside the timer. Timing runs were pinned to logical CPU 21 and profiling runs to CPU 19. Other builds shared the machine.

Each of the 48 cases ran in 30 adjacent pairs, half in each order. Borderline results triggered a second pass in reverse case order for both policies. Each pair yielded one ratio, the v0.1.5 time per block divided by the v0.1.6 time per block. The median of the 60 ratios for the repeated line gives the speedup in the headline.

| 1 MiB, Normal | v0.1.6, MiB/s | Paired speedup | 95% CI |
| --- | --- | --- | --- |
| Repeated line | 64,937 | 9.695× | 9.177–9.781 |
| JSON | 11,819 | 1.000× | 0.996–1.004 |
| Silesia | 5,004 | 0.992× | 0.984–0.997 |
| Logs | 6,343 | 1.000× | 0.996–1.002 |

[Absolute throughput](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/report/matrix.csv) came from a separate experiment. In the [paired runs](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/report/pairs.csv), median times for the repeated line were 155.75 and 16.03 microseconds. Strict mode gained 9.511× on the same block.

The first and last rows are both logs. In the first, one match accounts for almost the entire mebibyte. In the last, the longest match spans 36 bytes and there are no overlaps at all. The longest match in JSON is 46 bytes. The Silesia sample contains just 2,112 bytes of overlapping matches. It showed a small slowdown.

Across the [whole matrix](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/report/gates.csv), the geometric mean was 1.203× in Normal and 1.209× in Strict. The worst Normal case was 1 KiB of logs. Its median of 0.95069× barely cleared the 0.95 threshold, and its interval of 0.94017–0.95729 straddles that line. On a [separate corpus](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/measurements/v016/holdout/gates.csv), the four API means declined by 0.4–0.6%. The measurements can’t rule out losses larger than 5% on individual inputs.

The number 56 was doing two jobs. In the LZ4 block it specified **which bytes** to produce. In the machine code it determined **how soon** a load would ask for bytes the loop had just stored. Keeping the distance in the block and changing the distance in the loop let the decoder reach 896 bytes back and still get exactly the same 56-byte line.

---

[Source for v0.1.6](https://github.com/glebvmx/rattle-rnd/tree/v0.1.6) · [Plots and experimental results](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/performance.md) · [Raw CSV and JSON](https://github.com/glebvmx/rattle-rnd/tree/v0.1.6/docs/measurements/v016/raw) · [Reproduction guide](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/benchmark/study016/REPRODUCE.md) · [Scope of the proof](https://github.com/glebvmx/rattle-rnd/blob/v0.1.6/docs/VERIFICATION.md)
