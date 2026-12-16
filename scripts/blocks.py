"""Encode 128 KiB CheerpX GitHubDevice reads as deduplicated static gzip assets."""
import gzip
import hashlib
import json
from pathlib import Path
import sys

source = Path(sys.argv[1])
folder = Path(sys.argv[2])
(folder / 'blocks').mkdir(exist_ok=True, parents=True)
blocks = []
with source.open('rb') as f:
    while chunk := f.read(131072):
        if not chunk.strip(b'\0'):
            blocks.append(None)
            continue
        key = hashlib.sha256(chunk).hexdigest()
        path = folder / 'blocks' / (key + '.bin')
        if not path.exists():
            path.write_bytes(gzip.compress(chunk, compresslevel=5, mtime=0))
        blocks.append(key)
data = json.dumps(blocks, separators=(',', ':'))
name = source.name + '-' + hashlib.sha256(data.encode()).hexdigest()[:16]
(folder / (name + '.json')).write_text(data)
(folder / (name + '.meta')).write_text(str(source.stat().st_size) + '\n')
print(name)
