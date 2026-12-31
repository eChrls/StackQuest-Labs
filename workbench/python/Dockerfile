FROM codercom/code-server:4.151.0
USER root
RUN apt-get update && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends python3 python3-venv \
    && rm -rf /var/lib/apt/lists/*
# Dependencies of the converted exercises: sessions download nothing.
COPY lab-10-leetcode-interview/track-python/requirements.txt /tmp/lab-10.txt
COPY lab-10-leetcode-interview/sql-track/requirements.txt /tmp/lab-10-sql.txt
COPY lab-06-python-data-engineering/requirements.txt /tmp/lab-06.txt
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r /tmp/lab-10.txt -r /tmp/lab-10-sql.txt -r /tmp/lab-06.txt
# Lab 07 pins other versions of Pydantic and Uvicorn, so it has its own environment.
COPY lab-07-applied-ai-engineering/pyproject.toml /tmp/lab-07.toml
RUN python3 -c "import tomllib; p = tomllib.load(open('/tmp/lab-07.toml', 'rb'))['project']; print(*p['dependencies'], *p['optional-dependencies']['test'], sep=chr(10))" > /tmp/lab-07.txt \
    && python3 -m venv /opt/venv-lab07 && /opt/venv-lab07/bin/pip install --no-cache-dir -r /tmp/lab-07.txt
ENV PATH=/opt/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension ms-python.python --install-extension ms-python.debugpy \
    && rm -rf /tmp/setup && chown -R coder:coder /opt/stackquest
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
RUN sh /tmp/setup.sh
USER coder
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-workspace-trust", "--disable-telemetry", "--disable-update-check", "--disable-proxy", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
