---
repo: "https://github.com/glebvmx/rattle-rnd"
seotitle: "Strict LZ4 Block Decoding in Rattle"
title: "Two LZ4 Blocks, One Output. Which Block Breaks the Rules?"
description: "Two LZ4 blocks expand to the same 13 bytes. A strict decoder accepts only one. The difference comes down to where the second A came from."
slugid: "rattle-strict-lz4"
draft: true
# Draft preview. Set both dates to the first publication time before release.
date: "2026-12-28T09:12:16Z"
lastmod: "2026-12-28T09:12:16Z"
related: ["/articles/rattle-decode-into", "/engineering"]
---

The first block takes ten bytes to encode. The second takes eleven. Both use valid offsets. Both expand to `AAAAAAAABCDEF`. Even a test that compares every byte against a known answer misses the error in the second block.

    13 41 01 00 50 42 43 44 45 46
    22 41 41 01 00 50 42 43 44 45 46

During the [Rattle on Legs review of 0.1.3](https://github.com/glebvmx/rattle-rnd/issues/9#issuecomment-8132905357), the registry maintainer built the library in a clean project. The proof checker accepted it. The tests passed. The package listing gained a note explaining that the formal model omitted two restrictions on the end of an LZ4 block.

How can a decoder with a machine-checked proof miss a format violation?

## Where the second A came from

The high nibble of the first token, `13`, calls for one literal. The next byte is `41`, the letter A. The two bytes `01 00` give a distance of one. Add four to the low nibble of the token to get a match length of seven.

Only one A exists when copying begins. Each copy immediately supplies the next byte to copy. Seven steps later, the buffer contains eight As.

The second block opens with `22`, two literals and a match of six. Both blocks end with `50` followed by the five letters BCDEF. Of the thirteen output positions, only the second changes its origin.

{{< rattle-strict >}}

The [LZ4 ending rules](https://github.com/lz4/lz4/blob/364d0b18341aef3ea6f9e42f8f0b49d074bc36bf/doc/lz4_Block_format.md#end-of-block-conditions) require the final sequence to contain only literals. In a block with a match, at least five literals must come last, and at least twelve output bytes must remain at the start of the last match.

In the first block the distance is 7 + 5 = 12 bytes. In the second block the distance is just 6 + 5 = 11. Change the final token from `50` to `60` and append the letter G. The second block now passes both checks. The first eight As stay exactly where they were.

## What the earlier proof established

The [original model](https://github.com/glebvmx/rattle-rnd/blob/450fb2a27efc87268895c3a9b51ef98912d0ad8b/specs/Lz4.antt) answers a question about expansion. It requires a final literal sequence, checks that the input supplies the requested bytes, handles lengths and validates each offset. An A read from the block and an A copied from the prefix have the same value.

Any function given only the output must return the same answer for both encodings. Distinguishing the blocks requires some information about the parse.

The specification permits a decoder to reject violations of the ending rules. A reader recovering old data may value compatibility. A compressor test needs to catch the violation. The original `decode` and the command line retain their behaviour. For independent raw blocks without an external dictionary, [rattle_lz4_block 0.1.4](https://github.com/glebvmx/rattle-rnd/blob/1e9240995b25f33d7e0bb38167b4a4c6473c76c5/docs/API.md) adds three entry points that check the ending. They are `decode_strict`, `decode_strict_with_capacity` and `decode_strict_into`.

## How much history has to survive

The [AnTT trace](https://github.com/glebvmx/rattle-rnd/blob/1e9240995b25f33d7e0bb38167b4a4c6473c76c5/specs/Trace.antt) records tokens, literals, positions, distances and match lengths. Its ending rule uses a position. Let S be the zero-based start of the last match, M its length, L the number of final literals and N the output size.

    N = S + M + L
    S + 12 ≤ N  ⇔  M + L ≥ 12

Only literal bytes follow the last match. That accounts for every term in the first line. The theorem `last_match_equation` establishes this identity for a complete parse.

At the end of the block the decoder already knows L. Only M has to survive from the previous iteration. Every match contributes at least four bytes, leaving zero available to indicate that there was no match. A literal-only block can be short. Even `00` is valid and produces an empty result. Empty compressed input fails because it has no token.

No match follows the last sequence of literals. That leaves the low four bits of its token unused. Both `10 41` and `1f 41` are valid encodings of a single A.

The model adds natural numbers. The [executable check](https://github.com/glebvmx/rattle-rnd/blob/1e9240995b25f33d7e0bb38167b4a4c6473c76c5/src/lib.rt#L447-L455) uses guarded subtraction on machine words.

    let distance = 12usize;
    if last == 0 { return true; }
    if literals < 5 { return false; }
    if literals >= distance { return true; }
    last >= distance - literals

Only values of L from 5 through 11 reach the subtraction. The difference lies between 1 and 7.

## When the reader gets ahead of the writer

For two short sequences the decoder can read the second token before it writes the first match. Sometimes the fast path handles the second sequence too. Sometimes the general loop has to parse it again.

Consider two matches of length seven and six, followed by five literals. If the fast path commits both, `last` must hold six. If it only previews the second, it must keep seven and leave the cursor on the second token. The general loop will record six when it commits that match.

A stale seven changes the distance from eleven to twelve without changing a single output byte. The [boundary test](https://github.com/glebvmx/rattle-rnd/blob/1e9240995b25f33d7e0bb38167b4a4c6473c76c5/ci/src/lib.rt) swaps the match lengths and forces both paths.

## A proof in both directions

The theorem `strict_equivalence` relates the strict model to a complete parse satisfying the ending rules.

- For every success there is a parse that consumes the entire block, produces those exact bytes and has a valid ending.
- Given such a parse, the strict model returns its output.

The theorem `strict_refinement` gives the same bytes under the original policy for every strict success. Rattle contracts connect these models to returning calls. A human still has to interpret the written specification. The proof cannot guarantee that the operating system will supply memory for an arbitrary expansion.

There is a practical consequence for a [reusable buffer](/articles/rattle-decode-into/). The check can fail after the last byte has been written. On `None`, discard the contents. The vector itself is ready for another call.

## What broke when twelve became eleven

In a disposable worktree, the executable threshold dropped by one. Both models still required twelve. AnTT stopped at the obligation `strict_tail-returns`.

After a proof failure Rattle withholds the runnable test program. For a second experiment, a [host script](https://github.com/glebvmx/rattle-rnd/blob/1e9240995b25f33d7e0bb38167b4a4c6473c76c5/ci/boundary_control.py) passed the function bodies and the same boundary test to rustc with adapters for two slice operations. The original test passed. The mutant returned all thirteen bytes from the opening example where the assertion expected `None`.

## The cost of checking

The experiment used one logical CPU on a Ryzen 9 5900X. Six data families crossed with three block sizes, 4 KiB, 64 KiB and 1 MiB, gave eighteen combinations. Each ran for eighteen rounds, rotating the order of nine modes. Each timed sample decoded four passes over 64 MiB.

{{< rattle-strict-rates >}}

Across all eighteen combinations, strict decoding with a reusable buffer reached 87.54% of liblz4 throughput. It took 1.09% less time than permissive decoding in this run. Is that evidence of a speedup?

The permissive timing programs built from 0.1.3 and 0.1.4 were byte-for-byte identical. Even their timings differed slightly, and the 95% interval for the difference excluded zero. Repeated measurements can reproduce a systematic bias. That makes it difficult to attribute a one-percent difference to the check.

A separate pass over the compressed structure had a much clearer cost. With a reusable buffer, scanning first and then running the permissive decoder took 57.90% more time than checking the ending in one pass. The [protocol and raw results](https://github.com/glebvmx/rattle-rnd/blob/1e9240995b25f33d7e0bb38167b4a4c6473c76c5/docs/STRICT_LZ4.md#13-measuring-the-cost) document the paired comparisons.

A useful compressor regression test keeps two encodings of the same output side by side. One should pass the format check and the other should fail. Here it took a single A to tell them apart.
