#!/usr/bin/env bash
set -uo pipefail

echo "===RBENV_INIT==="
eval "$(rbenv init - bash)"

echo "===RUBY_BUILD_VERSION==="
ruby-build --version

echo "===INSTALLING_RUBY_3.2.3==="
timeout 1200 rbenv install -v 3.2.3
INSTALL_EXIT=$?
echo "===INSTALL_EXIT_CODE=${INSTALL_EXIT}==="

echo "===RBENV_VERSIONS==="
rbenv versions

if [ "$INSTALL_EXIT" -eq 0 ]; then
  echo "===SETTING_LOCAL_VERSION==="
  cd /mnt/c/Users/QXZ6U5S/FinanceProject/FinanceProject || exit 1
  rbenv local 3.2.3
  rbenv rehash
  echo "===RUBY_VERSION==="
  ruby -v
fi

echo "===DONE==="
