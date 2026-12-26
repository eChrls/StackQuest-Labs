#!/bin/sh
# Deja el editor sin IA y con los ajustes de StackQuest. Se ejecuta al construir la imagen.
set -eu
vscode=/usr/lib/code-server/lib/vscode
workbench=$vscode/out/vs/code/browser/workbench/workbench.js

rm -rf "$vscode/extensions/copilot"
# El ajuste chat.disableAIFeatures lo oculta todo menos la orden que vuelve a activar Copilot.
sed -i -E 's/(CHAT_SETUP_ACTION_LABEL,category:[^,]+,)f1:!0/\1f1:!1/' "$workbench"
grep -qE 'CHAT_SETUP_ACTION_LABEL,category:[^,]+,f1:!1' "$workbench" || {
  echo "Esta versión de code-server ya no declara igual la orden de Copilot: revisa setup.sh" >&2
  exit 1
}

# VS Code lee unos ajustes de la máquina y otros solo del usuario.
mkdir -p /opt/stackquest/data/Machine /opt/stackquest/data/User /workspace
cp /tmp/settings.json /opt/stackquest/data/Machine/settings.json
cp /tmp/settings.json /opt/stackquest/data/User/settings.json
chown -R coder:coder /opt/stackquest/data /workspace
