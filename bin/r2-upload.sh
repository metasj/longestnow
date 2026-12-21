#!/bin/bash
# Upload a folder of sealed files (made by `tln lock --out`) to a Cloudflare R2 bucket.
#   usage: bin/r2-upload.sh <folder> <bucket>/<prefix>
#
# Fast way (one process, 32 files at once): rclone with a remote named "r2" (or $R2_REMOTE).
# It syncs: files already in the bucket are skipped, so a stopped run picks up where it left off, and
# files the folder no longer holds (old seals that `tln lock` cleared) are deleted from <bucket>/<prefix>.
# One-time setup (docs/projects.md): brew install rclone, then
#   rclone config create r2 s3 provider Cloudflare access_key_id <id> secret_access_key <secret> \
#     endpoint https://<account-id>.r2.cloudflarestorage.com acl private no_check_bucket true
#
# Slow way, when there is no such remote: wrangler, one file at a time (about one a second), eight at
# once, with its chatter in <folder>.upload.log and a dot per file on screen; it too skips what it sent.
dir="$1"; dest="$2"
[ -d "$dir" ] && [ -n "$dest" ] || { echo "usage: $0 <folder> <bucket>/<prefix>"; exit 1; }
remote="${R2_REMOTE:-r2}"
total=$(ls "$dir" | wc -l | tr -d ' ')

if command -v rclone >/dev/null && rclone listremotes 2>/dev/null | grep -qx "$remote:"; then
  echo "syncing $total files to $remote:$dest with rclone"
  exec rclone sync "$dir" "$remote:$dest" --transfers 32 --checkers 32 --size-only --s3-no-check-bucket --stats-one-line --progress
fi

echo "(no rclone remote \"$remote\": using wrangler, about a file a second; see bin/r2-upload.sh for the fast way)"
log="${dir%/}.upload.log"; touch "$log"
todo=$(ls "$dir" | grep -vxFf <(sed -n "s/^ok //p" "$log") | wc -l | tr -d ' ')
echo "uploading $todo of $total files to $dest (a dot per file; details in $log)"
export dir dest log
ls "$dir" | grep -vxFf <(sed -n 's/^ok //p' "$log") | xargs -P 8 -I{} sh -c '
  out=$(npx --yes wrangler r2 object put "$dest/$1" --file "$dir/$1" --content-type application/octet-stream --remote 2>&1)
  if [ $? -eq 0 ]; then printf .; echo "ok $1" >> "$log"
  else printf "\nfailed: %s\n%s\n" "$1" "$out" | tee -a "$log" >&2; exit 1; fi' _ {}
status=$?
ok=$(sort -u "$log" | grep -c "^ok ")
echo; echo "uploaded $ok of $total files to $dest"
[ $status -eq 0 ] || { echo "some failed; run again to retry just those, or see $log"; exit 1; }
