#!/bin/sh
# Publish the Inkwood PWA from this folder or an extracted distribution.
set -eu
cd "$(dirname "$0")"
repo=jinto-joseph/BookShelf
remote="https://github.com/$repo.git"
branch=jinto
export GH_HOST=github.com

for program in git gh; do
  if ! command -v "$program" >/dev/null 2>&1; then
    echo "Install Git and GitHub CLI (https://cli.github.com/) before publishing." >&2
    exit 1
  fi
done
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  gh auth login --hostname github.com --git-protocol https --web
fi
if [ "$(gh api "repos/$repo" --jq .permissions.push)" != true ]; then
  echo "Sign in with write access to $repo using gh auth login, or run gh auth switch." >&2
  exit 1
fi

if [ "$(gh api "repos/$repo" --jq .has_pages)" = true ]; then
  pages=existing
  source=$(gh api "repos/$repo/pages" --jq '[.build_type,.source.branch,.source.path] | join(" ")')
  if [ "$source" != "legacy $branch /" ]; then
    echo "Pages already uses another source. Check https://github.com/$repo/settings/pages" >&2
    exit 1
  fi
else
  pages=new
fi

# Explicit package list. Never include exports, local credentials or personal documents.
set -- .nojekyll PAGE-SOURCES.md README.md THREE-LICENSE.txt app.js books.js adviser.js bible.js reading.css reading-test.cjs \
  canvas-renderer.js covers.js desk.js editions.js face-engine.html face-engine.js game.js \
  home-life.js living.css house-preview.png balcony-preview.png memory-preview.png house-test.cjs house.css house.js icon-192.png icon-512.png index.html \
  manifest.webmanifest metadata.js model.js rooms.png start.sh style.css sw.js \
  test.cjs three.min.js unlock.js world.js publish.sh
if [ ! -e .git ]; then
  git init -b "$branch"
  git remote add origin "$remote"
fi
if [ "$(git remote get-url --push origin)" != "$remote" ] || [ "$(git branch --show-current)" != "$branch" ]; then
  echo "Check that this folder is on the $branch branch of $remote." >&2
  exit 1
fi
github_git() {
  git -c credential.helper= -c 'credential.https://github.com.helper=!gh auth git-credential' "$@"
}
if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  git diff --cached --quiet || { echo "Review staged changes before publishing." >&2; exit 1; }
  # A fresh ZIP can extend the exact release it was built from. If the owner
  # has already changed the branch, let them merge from a normal checkout.
  remote_head=$(github_git ls-remote --heads origin "refs/heads/$branch")
  if [ -n "$remote_head" ]; then
    github_git fetch --no-tags origin "refs/heads/$branch"
    base=$(git rev-parse FETCH_HEAD)
    case "$base" in
      c623f92dec96d3475820fb1da7cc5c9cbccb2580|082e02dc42377ac362e21cf2d2b0a2f14e0e08c0|ac2d98d5220dd9bab053750a549b38c1d76369bd|92f8aae0a5db0272d24526f09f7a36c4d1d31eb5) ;;
      *)
      echo "GitHub already has a different revision. Use your existing jinto checkout to review and merge." >&2
      exit 1 ;;
    esac
    if [ "$base" = ac2d98d5220dd9bab053750a549b38c1d76369bd ] || [ "$base" = 92f8aae0a5db0272d24526f09f7a36c4d1d31eb5 ]; then
      # Preserve the previous release artifacts from the published tree.
      git read-tree "$base"
      for artifact in $(git ls-tree -r --name-only "$base" -- Inkwood-3D.zip Inkwood-Reading.zip previews); do
        if [ ! -e "$artifact" ]; then git checkout-index -- "$artifact"; fi
      done
    fi
    git update-ref "refs/heads/$branch" "$base" ""
  fi
  git add -- "$@"
  git -c user.name=Inkwood -c user.email=inkwood@users.noreply.github.com commit -m "Add Inkwood 3D bookshelf PWA"
fi
# Only allow legacy files that are unchanged from the known publication.
for prior in 92f8aae0a5db0272d24526f09f7a36c4d1d31eb5 ac2d98d5220dd9bab053750a549b38c1d76369bd; do
  if git cat-file -e "$prior^{commit}" 2>/dev/null && git diff --quiet "$prior" HEAD -- Inkwood-3D.zip Inkwood-Reading.zip previews; then
    set -- "$@" $(git ls-tree -r --name-only "$prior" -- Inkwood-3D.zip Inkwood-Reading.zip previews)
    break
  fi
done
if ! git diff --quiet HEAD || [ "$(git ls-tree -r --name-only HEAD | LC_ALL=C sort)" != "$(printf '%s\n' "$@" | LC_ALL=C sort)" ]; then
  echo "Review and commit your changes. Only the app files listed in publish.sh should be tracked." >&2
  exit 1
fi
github_git push -u origin "HEAD:refs/heads/$branch"

if [ "$pages" = new ]; then
  if ! gh api --method POST "repos/$repo/pages" -f "source[branch]=$branch" -f 'source[path]=/' >/dev/null; then
    echo "The code was pushed. To enable Pages choose Deploy from a branch, jinto, / (root) at https://github.com/$repo/settings/pages" >&2
    exit 1
  fi
fi
echo 'After GitHub completes the Pages build, visit https://jinto-joseph.github.io/BookShelf/'
