"""Crop thumbnails for catalog IDs passed on the command line (requires Pillow)."""
import json
import sys
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1]
catalog = {a['id']: a for a in json.loads((root / 'data/assets.json').read_text(encoding='utf-8'))}


def load(path):
    with Image.open(root / path) as original:
        return original.convert('RGBA')


if not sys.argv[1:]:
    sys.exit('Pass one or more asset IDs. Existing detail previews are built separately.')

for asset_id in sys.argv[1:]:
    asset = catalog[asset_id]
    image = load(asset['path'])
    if asset.get('backPath'):
        image = Image.alpha_composite(load(asset['backPath']), image)
    bounds = image.getbbox()
    if not bounds:
        sys.exit(f'{asset_id} has no visible pixels')
    image = image.crop(bounds)
    image.thumbnail((160, 160), Image.Resampling.LANCZOS)
    image.save(root / asset['thumbnail'], lossless=True)
