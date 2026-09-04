#!/usr/bin/env bash
#
# Minimal secret scanner for tracked files.
#
# Reports the file, line number, and pattern CATEGORY only. It never prints the
# matching value, so a true positive cannot leak the credential into CI logs.
#
# Scope: tracked files in the working tree. Git history is deliberately NOT
# scanned here — rewriting history is out of scope for CI, so a history finding
# would be an unactionable failure.
#
# Exit 0 = clean, 1 = findings.

set -uo pipefail

cd "$(dirname "$0")/.."

status=0

report() {
  # $1 = category, $2 = regex
  local category="$1" pattern="$2" hits
  hits=$(git ls-files -z \
    | xargs -0 grep -n -I -E "$pattern" 2>/dev/null \
    | cut -d: -f1,2 \
    | grep -v -E '^scripts/scan_secrets\.sh:' || true)
  if [ -n "$hits" ]; then
    while IFS= read -r loc; do
      [ -z "$loc" ] && continue
      echo "::error::possible ${category} at ${loc}"
      status=1
    done <<< "$hits"
  fi
}

report "anthropic-live-key"  'sk-ant-api[0-9]{2}-[A-Za-z0-9_-]{20,}'
report "stripe-live-key"     '(sk|rk)_live_[A-Za-z0-9]{20,}'
report "openai-live-key"     'sk-proj-[A-Za-z0-9_-]{20,}'
report "github-token"        'gh[pousr]_[A-Za-z0-9]{36}'
report "aws-access-key-id"   'AKIA[0-9A-Z]{16}'
report "private-key-block"   '-----BEGIN [A-Z ]*PRIVATE KEY-----'
report "jwt-or-service-role" 'eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}'
report "signed-url"          '[?&](X-Amz-Signature|Signature|token)=[A-Za-z0-9%/+_-]{40,}'

# Reject tracked .env files. Templates (.env.example, .env.local.example) are
# expected and allowed; a real .env is not.
env_files=$(git ls-files | grep -E '(^|/)\.env(\.[A-Za-z0-9_-]+)?$' | grep -v -E '\.example$' || true)
if [ -n "$env_files" ]; then
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    echo "::error::tracked environment file: ${f}"
    status=1
  done <<< "$env_files"
fi

if [ "$status" -eq 0 ]; then
  echo "Secret scan: no findings in tracked files."
else
  echo "Secret scan: findings above. Values are intentionally not printed."
fi

exit "$status"
