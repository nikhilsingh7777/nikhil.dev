"""Convert only the new Blender shell material renders to web-ready WebP files."""
from pathlib import Path
import sys
from PIL import Image
src = Path(sys.argv[1])
target = Path(__file__).resolve().parents[1] / 'dist' / 'assets' / 'shell'
target.mkdir(parents=True, exist_ok=True)
for i in range(16):
    filename = f'shell-{i:03}'
    image = Image.open(src / (filename + '.png'))
    assert image.size == (1536, 972), (filename, image.size)
    assert image.mode == 'RGBA'
    # Preserve the rendered alpha and higher-resolution specimen; moderate
    # compression minimizes transfer costs and removes imperceptible noise.
    image.save(target / (filename + '.webp'), format='WEBP', quality=88, method=6)
