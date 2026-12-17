# Fastest Bulk IBAN Checksum Validator in Node

![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)
![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/airdropmenn-max/fastest-bulk-iban-validator/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/airdropmenn-max/fastest-bulk-iban-validator/reward.svg)

Entry for the [make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9):
validate one candidate IBAN per line (ISO 13616 mod-97) in pure Node,
least CPU wins.

## How it works

`main.ts` (plain JavaScript, Node 22) makes a single pass over the raw
input bytes:

- A 256-entry table classifies every byte: space, newline, invalid,
  digit value 0–9, or letter value 10–35 (both cases). Skipping spaces
  and folding case therefore cost nothing extra, and non-ASCII bytes
  classify as invalid, exactly as the rules require.
- The mod-97 step is a precomputed transition table
  `trans[body*36+v]`: folding one character into the remainder is a
  single lookup, with no modulo instruction in the hot loop.
- The rearranged number is the body (chars 4..end) followed by the head
  (chars 0..3, always six decimal digits), so the total is
  `body*10^6 + head` and `10^6 mod 97 = 27`; a second table
  precomputes whether that is 1 mod 97.
- A line known to be invalid (bad leading letters, a letter in the
  check digits, a stray character, length over 34) is skipped with a
  bare newline scan.
- Answers are written as bytes into a preallocated buffer — no string
  building, no regex, no BigInt.

It reads the single `.in` file from `MAKEFUN_INPUT_DIR` (fallback
`/input`) and writes the matching `.out` file to `MAKEFUN_OUTPUT_DIR`
(fallback `/output`).
