#!/bin/bash
set -euo pipefail
out="$PWD/disks"
mkdir -p "$out"
for system in debian alpine; do
  image=$system
  size=1024M
  if [[ $system == debian ]]; then image=debian_mini; size=3G; fi
  host=deb.debian.org
  if [[ $system == alpine ]]; then host=dl-cdn.alpinelinux.org; fi
  address=$(getent ahostsv4 "$host" | awk 'NR==1{print $1}')
  docker build --add-host="$host:$address" --platform linux/386 -t "shaugh-$system" -f "dockerfiles/$image" .
  container=$(docker create --platform linux/386 "shaugh-$system")
  mountpoint=$(mktemp -d)
  truncate -s "$size" "$system"
  mkfs.ext2 -q -F -m 0 -r 0 "$system"
  sudo mount -o loop "$system" "$mountpoint"
  trap 'sudo umount "$mountpoint"' EXIT
  docker export "$container" | sudo tar --numeric-owner -xpf - -C "$mountpoint"
  sudo umount "$mountpoint"
  trap - EXIT
  rmdir "$mountpoint"
  docker rm "$container"
  python3 scripts/blocks.py "$system" "$out" >"$out/$system.id"
  cat "$out/$system.id"
  rm "$system"
  du -sh "$out"
done
python3 -c "import json,pathlib; print(json.dumps({s:pathlib.Path('disks/'+s+'.id').read_text().strip() for s in ('debian','alpine')}))" >disks/images.json
test "$(du -sb disks | cut -f1)" -lt 780000000
