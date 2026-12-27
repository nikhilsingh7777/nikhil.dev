"""Encode the Blender crop pass into compact WebP assets; no image retouching."""
import sys, json
from pathlib import Path
from PIL import Image
source = Path(sys.argv[1])
dist = Path(__file__).resolve().parents[1] / 'dist'
target = dist / 'assets' / 'keyboard-detail'
target.mkdir(parents=True, exist_ok=True)
data = json.loads((source / 'metadata.json').read_text())
assert len(data['frames']) == 12, 'Expect all 12 typing poses'
for frame in data['frames']:
    name = frame.pop('name')
    image = Image.open(source / (name + '.png'))
    assert image.size == (frame['width'],frame['height']), (frame,image.size)
    frame['src'] = 'assets/keyboard-detail/' + name + '.webp'
    image.save(dist / frame['src'], format='WEBP', quality=93, method=6)
(dist / 'keyboard-detail-data.js').write_text('window.KEYBOARD_DETAIL = '+json.dumps(data,separators=(',',':'))+';\n')
