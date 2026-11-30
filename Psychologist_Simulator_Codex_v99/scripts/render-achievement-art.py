"""Export the approved square award illustrations as JPEGs for link previews."""
from pathlib import Path

from PIL import Image

awards = Path(__file__).resolve().parents[1] / 'dist/client/assets/achievements'
for illustration in sorted((awards / 'thumbs').glob('*.webp')):
    with Image.open(illustration) as image:
        image.convert('RGB').save(awards / (illustration.stem + '.jpg'), quality=92, optimize=True)
