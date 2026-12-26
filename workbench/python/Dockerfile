FROM codercom/code-server:4.151.0
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-venv \
    && rm -rf /var/lib/apt/lists/*
# Dependencias de los ejercicios convertidos: las sesiones no descargan nada.
COPY lab-10-leetcode-interview/track-python/requirements.txt /tmp/lab-10.txt
RUN python3 -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir -r /tmp/lab-10.txt
ENV PATH=/opt/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension ms-python.python --install-extension ms-python.debugpy \
    && rm -rf /tmp/setup /usr/lib/code-server/lib/vscode/extensions/copilot
COPY workbench/common/settings.json /opt/stackquest/data/Machine/settings.json
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
RUN mkdir -p /workspace && chown -R coder:coder /opt/stackquest /workspace
USER coder
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-telemetry", "--disable-update-check", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
