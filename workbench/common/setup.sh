#!/bin/sh
# Leaves the editor without AI and with the StackQuest settings. Runs when the image is built.
set -eu
vscode=/usr/lib/code-server/lib/vscode
workbench=$vscode/out/vs/code/browser/workbench/workbench.js

rm -rf "$vscode/extensions/copilot"
# The chat.disableAIFeatures setting hides everything except the command that turns Copilot back on.
sed -i -E 's/(CHAT_SETUP_ACTION_LABEL,category:[^,]+,)f1:!0/\1f1:!1/' "$workbench"
grep -qE 'CHAT_SETUP_ACTION_LABEL,category:[^,]+,f1:!1' "$workbench" || {
  echo "This version of code-server declares the Copilot command differently: check setup.sh" >&2
  exit 1
}

# The Angular language server takes 400 MB and starts with any TypeScript file: only where there is an Angular application.
for file in /opt/stackquest/extensions/angular.ng-template-*/package.json; do
  [ -f "$file" ] || continue
  sed -i -z -E 's/("activationEvents": *\[)[^]]*\]/\1"workspaceContains:**\/angular.json"]/' "$file"
  grep -q 'workspaceContains:\*\*/angular.json' "$file"
done

# VS Code reads some settings from the machine and others only from the user.
mkdir -p /opt/stackquest/data/Machine /opt/stackquest/data/User /workspace
cp /tmp/settings.json /opt/stackquest/data/Machine/settings.json
cp /tmp/settings.json /opt/stackquest/data/User/settings.json
chown -R coder:coder /opt/stackquest/data /workspace
