"""Compose large social previews from the game's approved illustrations and dialogue."""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1]
assets = root / 'dist/client/assets'
awards = assets / 'achievements'
cards = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import story from './dist/story.js'; import {achievementCatalogue} from './dist/achievements.js'; console.log(JSON.stringify(achievementCatalogue(story)))"
], cwd=root))


def lines(text, font, width):
    result = []
    for paragraph in text.splitlines():
        row = ''
        for word in paragraph.split():
            if row and font.getlength(row + ' ' + word) > width:
                result.append(row)
                row = ''
            row = (row + ' ' + word).strip()
        result.append(row)
    return result


for card in cards:
    page = Image.new('RGB', (1200, 630), '#29493e')
    draw = ImageDraw.Draw(page)
    with Image.open(awards / 'thumbs' / (card['id'] + '.webp')) as illustration:
        art = illustration.convert('RGB')
        draw.rectangle((0, 0, 447, 629), fill=art.getpixel((0, 0)))
        page.paste(art.resize((448, 448), Image.Resampling.LANCZOS), (0, 91))
    left, width = 504, 642
    brand = ImageFont.truetype('DejaVuSans.ttf', 32)
    quote = ImageFont.truetype('DejaVuSerif-Italic.ttf', 36)
    title = ImageFont.truetype(str(assets / 'caveat.ttf'), 86)
    heading = lines(card['title'], title, width)
    dialogue = lines(card['joke'], quote, width)
    draw.text((left, 50), 'Симулятор психолога', font=brand, fill='#e1dcc7', anchor='lt')
    draw.line((left, 106, left + width, 106), fill='#8a9c88', width=2)
    content_height = len(heading)*87 + 26 + len(dialogue)*49
    y = 120 + (460 - content_height)//2
    for line in heading:
        draw.text((left, y), line, font=title, fill='#fff6e2', anchor='lt')
        y += 87
    y += 26
    for line in dialogue:
        draw.text((left, y), line, font=quote, fill='#f1e7d3', anchor='lt')
        y += 49
    if y > page.height - 30:
        raise ValueError(f"Text does not fit: {card['id']}")
    page.save(awards / (card['id']+'.jpg'), quality=91, optimize=True)
