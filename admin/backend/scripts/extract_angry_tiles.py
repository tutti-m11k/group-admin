import os
from pathlib import Path
from PIL import Image

BASE_DIR = Path("/Users/loockas/Desktop/GroupAdminAPI/backend")
OUTPUT_DIR = BASE_DIR / "materials" / "sprites" / "angry_instruments"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# 1. Backgrounds from Pixel Adventure 1
BG_DIR = Path("/Users/loockas/BrickClash_4żywioły/Assets/Pixel Adventure 1/Assets/Background")
bg_files = {
  "bg_blue.png": "Blue.png",
  "bg_brown.png": "Brown.png",
  "bg_gray.png": "Gray.png",
  "bg_green.png": "Green.png",
  "bg_pink.png": "Pink.png",
  "bg_purple.png": "Purple.png",
  "bg_yellow.png": "Yellow.png",
}

for out_name, src_name in bg_files.items():
  src_path = BG_DIR / src_name
  if src_path.exists():
    img = Image.open(src_path)
    img.save(OUTPUT_DIR / out_name)
    print(f"Saved background: {out_name}")

# 2. Extract Terrain & Blocks from Pixel Adventure 1 Terrain (352x176, 16x16 tiles)
pa1_terrain_path = Path("/Users/loockas/BrickClash_4żywioły/Assets/Pixel Adventure 1/Assets/Terrain/Terrain (16x16) 1.png")
if pa1_terrain_path.exists():
  pa1_img = Image.open(pa1_terrain_path)
  
  # Crop specific 16x16 tiles
  tiles = {
    "ground_grass_top.png": (1, 1),      # Grass top center
    "ground_grass_left.png": (0, 1),     # Grass top left
    "ground_grass_right.png": (2, 1),    # Grass top right
    "ground_dirt.png": (1, 2),           # Dirt middle
    "ground_sand_top.png": (7, 1),       # Sand top
    "ground_stone_top.png": (13, 1),     # Stone top
    "wood_block.png": (4, 1),            # Wood tile
  }

  for out_name, (col, row) in tiles.items():
    x1, y1 = col * 16, row * 16
    x2, y2 = x1 + 16, y1 + 16
    cropped = pa1_img.crop((x1, y1, x2, y2))
    # Resize to 64x64 for clean crisp pixel art rendering
    scaled = cropped.resize((64, 64), Image.NEAREST)
    scaled.save(OUTPUT_DIR / out_name)
    print(f"Saved tile: {out_name}")

# 3. Extract Boxes & Items from Cainos Village Props (1024x1024)
cainos_props_path = Path("/Users/loockas/BrickClash_4żywioły/Assets/Cainos/Pixel Art Platformer - Village Props/Texture/TX Village Props.png")
if cainos_props_path.exists():
  cainos_img = Image.open(cainos_props_path)

  # Cainos props are arranged in 16x16 grid units (x, y in pixels)
  cainos_tiles = {
    "barrel_wood.png": (48, 16, 80, 48),       # Wooden Barrel (32x32)
    "barrel_metal.png": (80, 16, 112, 48),     # Metal/Oil Barrel
    "crate_wood.png": (16, 16, 48, 48),        # Wooden Box (32x32)
    "crate_wood_small.png": (16, 48, 32, 64),  # Small Wooden Box (16x16)
    "chest_closed.png": (96, 64, 128, 96),     # Chest (32x32)
    "sign_post.png": (400, 16, 432, 48),       # Wooden Signpost
    "fence_wood.png": (192, 16, 224, 48),      # Wooden Fence
  }

  for out_name, (x1, y1, x2, y2) in cainos_tiles.items():
    cropped = cainos_img.crop((x1, y1, x2, y2))
    w, h = cropped.size
    scaled = cropped.resize((w * 2, h * 2), Image.NEAREST)
    scaled.save(OUTPUT_DIR / out_name)
    print(f"Saved Cainos prop: {out_name}")

print("Successfully extracted Angry Instruments pixel art tileset!")
