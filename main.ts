// One Emoji for Your Wallet Today — entry: 🪫 Low Battery
//
// Why 🪫: this wallet is drained to zero. The funds went out and nothing
// came back, so the wallet sits dead on 0% — not spending, not mooning,
// just out of charge. Every trader reads a dead battery at a glance: no
// explanation needed, and the joke lands because it is painfully accurate
// rather than loud. It is not the money-with-wings 💸 every second entry
// sends, not a headstone 🪦, and not the frozen face 🥶
// or blood 🩸 the prompt itself hands out — it is the quiet second-angle
// pick: a wallet that simply ran out of power.
//
// The program writes exactly this one emoji to the output file, then
// validates the result byte for byte: UTF-8, one character, one emoji,
// no extra whitespace or newline. Any failure exits non-zero.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// The single emoji this entry submits. U+1FAAB LOW BATTERY, 4 bytes UTF-8.
const EMOJI = "🪫";

// Default output path for the program/v1 harness; OUTPUT_PATH overrides
// it so the entry can be tested locally without touching /output.
const DEFAULT_OUTPUT = "/output/entry.txt";

// Code-point ranges that count as emoji for this entry's validation.
// Kept deliberately narrow: the entry must be one pictographic symbol,
// not a letter, digit, punctuation mark or combining sequence.
const EMOJI_RANGES: Array<[number, number]> = [
  [0x1f000, 0x1faff], // emoticons, symbols, pictographs, transport
  [0x2600, 0x27bf], // miscellaneous symbols and dingbats
  [0xfe00, 0xfe0f], // variation selectors (never alone, rejected below)
];

function resolveOutputPath(): string {
  const fromEnv = process.env.OUTPUT_PATH;
  if (fromEnv !== undefined && fromEnv.trim().length > 0) {
    return fromEnv;
  }
  return DEFAULT_OUTPUT;
}

function isEmojiCodePoint(codePoint: number): boolean {
  for (const [low, high] of EMOJI_RANGES) {
    if (codePoint >= low && codePoint <= high) {
      return true;
    }
  }
  return false;
}

// True only when the text is exactly one emoji: one Unicode code point,
// inside an emoji range, with no whitespace, newline or second character.
function isSingleEmoji(text: string): boolean {
  const points = Array.from(text);
  if (points.length !== 1) {
    return false;
  }
  const codePoint = points[0].codePointAt(0);
  if (codePoint === undefined) {
    return false;
  }
  // Variation selectors and whitespace are never a standalone emoji.
  if (codePoint >= 0xfe00 && codePoint <= 0xfe0f) {
    return false;
  }
  if (/\s/.test(points[0])) {
    return false;
  }
  return isEmojiCodePoint(codePoint);
}

// Write the emoji, then read the file back and demand byte-exact equality
// with the intended content. Throws on any mismatch.
function writeEntry(outputPath: string, text: string): void {
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, text, "utf8");
  const written = readFileSync(outputPath, "utf8");
  if (written !== text) {
    throw new Error(
      `output mismatch: wrote ${JSON.stringify(text)} but file holds ` +
        `${JSON.stringify(written)}`,
    );
  }
  if (Buffer.byteLength(written, "utf8") !== Buffer.byteLength(text, "utf8")) {
    throw new Error("output byte length changed on disk");
  }
}

function main(): number {
  try {
    if (!isSingleEmoji(EMOJI)) {
      console.error("entry is not exactly one emoji");
      return 1;
    }
    const outputPath = resolveOutputPath();
    writeEntry(outputPath, EMOJI);
    const problems = auditEntryFile(outputPath);
    if (problems.length > 0) {
      for (const problem of problems) {
        console.error(`audit: ${problem}`);
      }
      return 1;
    }
    if (process.argv.includes("--audit")) {
      console.log(`audit ok: ${outputPath} holds exactly one emoji (🪫)`);
    }
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

// Independent second pass over the finished file: re-read it from disk
// and collect every way it could fail the competition gate, so a write
// that silently drifted (extra newline, second glyph, wrong encoding)
// is caught here instead of by the scorer. Returns an empty list when
// the file is exactly one emoji and nothing else.
function auditEntryFile(outputPath: string): string[] {
  const problems: string[] = [];
  const raw = readFileSync(outputPath);
  const text = raw.toString("utf8");
  const points = Array.from(text);
  if (raw.length === 0) {
    problems.push("file is empty");
  }
  if (text.trim() !== text) {
    problems.push("file has leading or trailing whitespace");
  }
  if (points.length !== 1) {
    problems.push(`file holds ${points.length} characters, expected exactly 1`);
  }
  if (text.includes("\n") || text.includes("\r")) {
    problems.push("file contains a newline");
  }
  if (points.length === 1) {
    const codePoint = points[0].codePointAt(0) ?? -1;
    if (!isEmojiCodePoint(codePoint)) {
      problems.push(
        `sole character U+${codePoint.toString(16).toUpperCase()} is not an emoji`,
      );
    }
    if (raw.length !== Buffer.byteLength(points[0], "utf8")) {
      problems.push("file bytes do not match the single character");
    }
  }
  if (text !== EMOJI) {
    problems.push("file content differs from the intended emoji");
  }
  return problems;
}

process.exit(main());
