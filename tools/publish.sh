#!/usr/bin/env bash
# Puts dist/ on the gh-pages branch and pushes it. Run sync, build and check first.
set -euo pipefail
cd "$(dirname "$0")/.."
grep -q 'class="shplay"' dist/index.html || { echo "No game is out in dist/. Not published."; exit 1; }
if grep -rqI -e "$HOME" -e 'STAND-IN' dist; then echo "dist/ holds a private path or a stand-in. Not published."; exit 1; fi
git fetch -q origin gh-pages 2>/dev/null || true
parent=$(git rev-parse -q --verify refs/remotes/origin/gh-pages || true)
export GIT_INDEX_FILE; GIT_INDEX_FILE=$(mktemp -u)
git --work-tree=dist add -A -f .
tree=$(git write-tree); rm -f "$GIT_INDEX_FILE"
[ -n "$parent" ] && [ "$(git rev-parse "$parent^{tree}")" = "$tree" ] && { echo "Nothing new to publish."; exit 0; }
commit=$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "${1:-Publish site}" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>")
git push -q origin "$commit:refs/heads/gh-pages" && echo "Published $commit"
