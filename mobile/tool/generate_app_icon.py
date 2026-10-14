"""Generuje ikonę aplikacji (monogram GA) do assets/icon/app_icon.png.

Uruchomienie: python3 tool/generate_app_icon.py && dart run flutter_launcher_icons
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SIZE = 1024
TOP, BOTTOM = (15, 23, 42), (29, 78, 216)  # granat → błękit, jak w panelu
FONT_CANDIDATES = [
    ("/System/Library/Fonts/HelveticaNeue.ttc", 1),  # Helvetica Neue Bold
    ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 0),
]

image = Image.new("RGB", (SIZE, SIZE))
draw = ImageDraw.Draw(image)
for y in range(SIZE):
    for_x = y / (SIZE - 1)
    color = tuple(round(TOP[i] + (BOTTOM[i] - TOP[i]) * for_x) for i in range(3))
    draw.line([(0, y), (SIZE, y)], fill=color)

font = None
for path, index in FONT_CANDIDATES:
    try:
        font = ImageFont.truetype(path, 440, index=index)
        break
    except OSError:
        continue
font = font or ImageFont.load_default()

text = "GA"
box = draw.textbbox((0, 0), text, font=font)
x = (SIZE - (box[2] - box[0])) / 2 - box[0]
y = (SIZE - (box[3] - box[1])) / 2 - box[1]
draw.text((x, y), text, font=font, fill=(255, 255, 255))

# Akcent: krótka linia pod monogramem
draw.rounded_rectangle([(SIZE / 2 - 90, 770), (SIZE / 2 + 90, 798)], radius=14, fill=(96, 165, 250))

output = Path(__file__).resolve().parents[1] / "assets" / "icon" / "app_icon.png"
image.save(output)
print(f"Zapisano {output}")
