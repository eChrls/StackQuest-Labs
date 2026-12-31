#!/bin/sh
# Removes the AI of code-server (260 MB) and files that nobody runs. Runs when the base image is built.
set -eu
vscode=/usr/lib/code-server/lib/vscode
workbench=$vscode/out/vs/code/browser/workbench/workbench.js

rm -rf "$vscode/extensions/copilot" "$vscode"/node_modules/@microsoft/copilot-sdk-linux-*
# The server imports the small @microsoft/copilot-sdk when it starts: without its program it does nothing.
find /usr/lib/code-server -name '*.map' -type f -delete
# The chat.disableAIFeatures setting hides everything except the command that turns Copilot back on.
sed -i -E 's/(CHAT_SETUP_ACTION_LABEL,category:[^,]+,)f1:!0/\1f1:!1/' "$workbench"
grep -qE 'CHAT_SETUP_ACTION_LABEL,category:[^,]+,f1:!1' "$workbench" || {
  echo "This version of code-server declares the Copilot command differently: check trim-editor.sh" >&2
  exit 1
}
