# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.60.1", "brotli==1.1.0"]
# ///
"""Rebuild with `uv run tools/fonts/subset.py` after changing UI text. Add --check to verify coverage."""

import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

SRC = Path(__file__).resolve().parents[2] / "src"
FONTS = SRC / "assets/font"


def game_characters():
    chars = set(range(32, 127))
    for path in SRC.rglob("*"):
        if path.suffix not in {".vue", ".ts", ".scss", ".css"} or path.name.endswith(".spec.ts"):
            continue
        chars.update(ord(c) for c in path.read_text(encoding="utf-8") if ord(c) > 127)
    return chars


def generate(weight, codepoints, output):
    source = FONTS / "pretendard/woff2" / f"Pretendard-{weight}.woff2"
    with TTFont(source, recalcTimestamp=False) as font:
        options = subset.Options()
        options.name_IDs = ["*"]
        options.name_languages = ["*"]
        subsetter = subset.Subsetter(options=options)
        subsetter.populate(unicodes=codepoints)
        subsetter.subset(font)

        # The OFL reserves the original family name. Retain the license and credits.
        for record in font["name"].names:
            if record.nameID in {1, 3, 4, 6, 16}:
                family = "SeatSans" if record.nameID in {3, 6} else "Seat Sans"
                record.string = record.toUnicode().replace("Pretendard", family).encode(record.getEncoding())
        font.save(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify committed files without writing")
    args = parser.parse_args()
    chars = game_characters()
    # The language switch is visible in English too. Keep those three syllables in the base file.
    hangul = {cp for cp in chars if 0xAC00 <= cp <= 0xD7A3} - set(map(ord, "한국어"))
    output = FONTS / "seat-sans"
    if not args.check:
        output.mkdir(exist_ok=True)
    for weight in ("Regular", "Medium", "Bold"):
        # Both languages of the offline seating chart use the same bold face.
        groups = {"": chars} if weight == "Bold" else {"": chars - hangul, "-ko": hangul}
        for suffix, required in groups.items():
            path = output / f"SeatSans-{weight}{suffix}.woff2"
            if not args.check:
                generate(weight, required, path)
            with TTFont(path) as font:
                missing = required - font.getBestCmap().keys()
                if missing:
                    raise SystemExit(f"{path.name} missing {''.join(map(chr, sorted(missing)))}")
                if font["name"].getDebugName(16) != "Seat Sans" or not font["name"].getDebugName(13):
                    raise SystemExit(f"Check family and license metadata in {path.name}")
            print(f"{path.name}: {path.stat().st_size} bytes, {len(required)} codepoints")


if __name__ == "__main__":
    main()
