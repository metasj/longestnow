#!/bin/sh
# Upload a folder of sealed files (made by `tln lock --out`) to a Cloudflare R2 bucket, eight at a time.
# Uses the wrangler login already on this machine.   usage: bin/r2-upload.sh <folder> <bucket>/<prefix>
set -e
dir="$1"; dest="$2"
[ -d "$dir" ] && [ -n "$dest" ] || { echo "usage: $0 <folder> <bucket>/<prefix>"; exit 1; }
ls "$dir" | xargs -P 8 -I{} npx --yes wrangler r2 object put "$dest/{}" --file "$dir/{}" --content-type application/octet-stream --remote >/dev/null
echo "uploaded $(ls "$dir" | wc -l | tr -d ' ') files to $dest"
