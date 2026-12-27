from pathlib import Path
import json
from PIL import Image
root=Path(__file__).resolve().parents[1]
out=root/'dist/assets/typing'
geometry=json.loads((out/'typing-geometry.json').read_text())
for frame in geometry[1:]:
    i=frame['i'];src=Path('/tmp')/f'nikhil-typing-{i:02}.png'
    im=Image.open(src);im.load()
    assert im.size==(1024,648), (src,im.size)
    im.save(out/f'typing-{i:02}.webp',format='WEBP',quality=88,method=4)
(root/'dist/typing-data.js').write_text('window.TYPING_FRAMES='+json.dumps(geometry,separators=(',',':'))+';\n')
print('Encoded',len(geometry)-1,'camera frames.')
