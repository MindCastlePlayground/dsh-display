"""Build the text face from the bundled Inkline Duo with fontTools[woff]."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

assets = Path(__file__).resolve().parents[1] / "lib" / "assets"
original = assets / "InklineDuo-e2b9242ff255.woff2"
font = TTFont(original, lazy=True, recalcTimestamp=False)
metrics = {cp: font["hmtx"][glyph] for cp, glyph in font.getBestCmap().items()}
# Only the unmodified text glyphs are used by controls and syntax-highlighted
# spans. Keep the full font available for Inkline's contextual colouring.
for table in ("GSUB", "COLR", "CPAL"):
    del font[table]
options = subset.Options()
options.name_IDs = ["*"]
options.layout_features = ["mark", "mkmk"]
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=metrics)
subsetter.subset(font)
instantiateVariableFont(font, {"THME": 0, "DPTH": 75}, inplace=True)
for entry in font["name"].names:
    if entry.nameID in (1, 3, 4, 6, 16):
        name = entry.toUnicode().replace("Inkline Duo", "Inkline Duo Text").replace("InklineDuo-", "InklineDuoText-")
        entry.string = name.encode(entry.getEncoding())
assert metrics == {cp: font["hmtx"][glyph] for cp, glyph in font.getBestCmap().items()}
target = assets / "InklineDuoText.woff2"
font.save(target)
print(f"{target.name}: {len(metrics)} code points, {target.stat().st_size} bytes")
