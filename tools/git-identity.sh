# Sourced by the publish scripts: commits to the public data site are made in a fresh folder, where git would use the
# global identity (often a private email). Use this repo's own identity instead, and only if its email is GitHub's
# noreply address (git config user.email <id>+<user>@users.noreply.github.com in this repo).
ROOT_ID=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
GIT_AUTHOR_NAME=$(git -C "$ROOT_ID" config user.name); GIT_AUTHOR_EMAIL=$(git -C "$ROOT_ID" config user.email)
case "$GIT_AUTHOR_EMAIL" in
  *@users.noreply.github.com) ;;
  *) echo "This repo's git email ($GIT_AUTHOR_EMAIL) is not a GitHub noreply address: it would be public on the data site."
     echo "Set one: git config user.email <id>+<user>@users.noreply.github.com"; exit 1 ;;
esac
export GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
