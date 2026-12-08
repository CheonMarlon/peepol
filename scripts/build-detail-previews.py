"""Rebuild the three optical crops from their unmodified source layers (Pillow)."""
from pathlib import Path
from PIL import Image

assets = Path(__file__).resolve().parents[1] / 'assets'


def layer(name, box):
    with Image.open(assets / 'original' / f'{name}.png') as image:
        return image.convert('RGBA').crop(box)


def save(image, name):
    image.save(assets / 'thumbnails' / f'{name}.webp', lossless=True)


# The isolated mark at (591, 682) isn't part of the expression.
save(layer('face-emotion/cry', (358, 154, 460, 254)), 'face-emotion-cry')

# Use one portrait scale for tiny details. Only the previews include the face.
portrait = (325, 132, 485, 292)
face = layer('body-position/white/p1-white', portrait)
face.alpha_composite(layer('face-emotion/default', portrait))
for name in ('mole', 'nose-piercing'):
    accessory = layer(f'accessories/{name}', portrait)
    assert accessory.getbbox() is not None
    save(Image.alpha_composite(face, accessory), f'accessories-{name}')
