#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/cloud-common.sh
[[ "${1:-}" == --delete-credora-hackathon ]] || {
  echo 'Tras autorización de borrado, ejecuta scripts/cleanup.sh --delete-credora-hackathon.' >&2
  exit 2
}
state=$(stack_status "$stack")
if [[ "$state" != ABSENT ]]; then
  aws cloudformation delete-stack --stack-name "$stack"
  aws cloudformation wait stack-delete-complete --stack-name "$stack"
fi
state=$(stack_status "$artifacts")
if [[ "$state" != ABSENT ]]; then
  bucket=$(artifact_bucket)
  [[ -n "$bucket" && "$bucket" != None ]] || exit 1
  aws s3 rm "s3://$bucket/builds/" --recursive --only-show-errors
  aws cloudformation delete-stack --stack-name "$artifacts"
  aws cloudformation wait stack-delete-complete --stack-name "$artifacts"
fi
echo 'Stacks retirados. Revisa el parámetro SSM externo, las alertas y la facturación en consola.'
