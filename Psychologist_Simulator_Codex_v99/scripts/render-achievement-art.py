"""Typeset sharing cards using the same original illustrations as the in-game list."""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageStat

root = Path(__file__).resolve().parents[1]
assets = root / 'dist/client/assets'
out = assets / 'achievements'
illustrations = out / 'thumbs'
catalogue = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    """import story from './dist/story.js';
import {achievementCatalogue} from './dist/achievements.js';
console.log(JSON.stringify(achievementCatalogue(story)));"""
], cwd=root))

paper = '#fcf6eb'
green = '#314c40'
ink = '#493e30'
muted = '#675947'
rule = '#ccbda6'


def wrap(text, font, width):
    lines = []
    for word in text.split():
        if lines and font.getlength(lines[-1] + ' ' + word) <= width:
            lines[-1] += ' ' + word
        else:
            lines.append(word)
    return lines


def block(draw, x, y, lines, font, color, leading):
    for line in lines:
        draw.text((x, y), line, font=font, fill=color, anchor='lt')
        y += leading
    return y


# A separate wordmark keeps all lettering outside the square artwork the app uses.
wordmark = Image.open(assets / 'logo-approved.png').convert('L')
wordmark = wordmark.crop(wordmark.point(lambda v: 255 if v < 140 else 0).getbbox())
wordmark.thumbnail((199, 64), Image.Resampling.LANCZOS)
wordmark = ImageOps.colorize(ImageOps.autocontrast(wordmark, cutoff=1), ink, paper, whitepoint=216)

caption = ImageFont.truetype('DejaVuSans.ttf', 22)
condition = ImageFont.truetype('DejaVuSans.ttf', 24)
comment = ImageFont.truetype('DejaVuSerif-Italic.ttf', 30)
resample = Image.Resampling.LANCZOS

for card in catalogue:
    illustration = Image.open(illustrations / (card['id'] + '.webp')).convert('RGB')
    # Carry the watercolor paper into the unprinted margin around the illustration.
    ground = tuple(round(v) for v in ImageStat.Stat(illustration.crop((0, 0, 10, 10))).median)
    image = Image.new('RGB', (1200, 630), paper)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 554, 629), fill=ground)
    art = illustration.resize((510, 510), resample)
    mask = Image.new('L', art.size, 0)
    ImageDraw.Draw(mask).rectangle((5, 5, 504, 504), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(4))
    image.paste(art, (23, 60), mask)
    draw.line((555, 0, 555, 629), fill=rule, width=1)

    left = 606
    width = 536
    draw.text((left, 58), 'Достижение', font=caption, fill=green, anchor='lt')
    draw.line((left + 154, 70, left + width, 70), fill=rule, width=1)
    joke = wrap(card['joke'], comment, width)
    requirement = wrap(card['condition'], condition, width)
    for size in range(72, 47, -2):
        title = ImageFont.truetype(str(assets / 'caveat.ttf'), size)
        heading = wrap(card['title'], title, width)
        title_leading = size + 2
        height = len(heading)*title_leading + 19 + len(joke)*39 + 27 + len(requirement)*33
        if len(heading) <= 2 and height <= 389:
            break
    else:
        raise ValueError(f"Text does not fit the card: {card['id']}")
    y = 111 + (389 - height)//2
    y = block(draw, left, y, heading, title, green, title_leading) + 19
    y = block(draw, left+2, y, joke, comment, ink, 39) + 27
    draw.line((left+2, y-14, left+49, y-14), fill=rule, width=2)
    block(draw, left+2, y, requirement, condition, muted, 33)

    image.paste(wordmark, (left, 563 - wordmark.height//2))
    image.save(out / (card['id'] + '.jpg'), quality=90, optimize=True, subsampling=0)
