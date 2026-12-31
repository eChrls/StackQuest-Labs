FROM codercom/code-server:4.151.0
USER root
RUN apt-get update && apt-get upgrade -y \
    && apt-get install -y --no-install-recommends python3 python3-venv \
    && rm -rf /var/lib/apt/lists/*
COPY workbench/devops/requirements.txt /tmp/requirements.txt
RUN python3 -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt
# Terraform and the only provider the lab uses, unpacked so that "terraform init" links it instead of copying it.
RUN set -eu; arch="$(dpkg --print-architecture)"; \
    case "$arch" in \
      amd64) tf=c020da3e2b9e6ab1484119034bfe4233aa2b1669fc10e2455edded020ccd0510; aws=1589a2266af699cbd5d80737a0fe02e54ec9cf2ca54e7e00ac51c7359056f274 ;; \
      arm64) tf=f776c79bfd8ab9c2ddef36a2a2c27b8b44f9cd0ab56f7e6ce1e39e5884a985db; aws=6330766f1d85f01ae6ea90d1b214b8b74cc8c1badc4696b165b36ddd4cc15f7b ;; \
      *) echo "Unsupported architecture: $arch" >&2; exit 1 ;; \
    esac; \
    fetch() { curl -fsSL -o /tmp/dl.zip "https://releases.hashicorp.com/$1" && echo "$2  /tmp/dl.zip" | sha256sum -c -; }; \
    fetch "terraform/1.17.3/terraform_1.17.3_linux_$arch.zip" "$tf"; \
    python3 -m zipfile -e /tmp/dl.zip /tmp/tf && install -m 755 /tmp/tf/terraform /usr/local/bin/terraform; \
    fetch "terraform-provider-aws/5.100.0/terraform-provider-aws_5.100.0_linux_$arch.zip" "$aws"; \
    mirror="/opt/terraform/mirror/registry.terraform.io/hashicorp/aws/5.100.0/linux_$arch"; \
    python3 -m zipfile -e /tmp/dl.zip "$mirror" && chmod 755 "$mirror"/terraform-provider-aws*; \
    rm -rf /tmp/dl.zip /tmp/tf
COPY workbench/devops/terraformrc /opt/terraform/terraformrc
ENV PATH=/opt/venv/bin:$PATH PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    TF_CLI_CONFIG_FILE=/opt/terraform/terraformrc CHECKPOINT_DISABLE=1
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension hashicorp.terraform@2.40.1 \
    && rm -rf /tmp/setup && chown -R coder:coder /opt/stackquest
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
RUN sh /tmp/setup.sh
USER coder
WORKDIR /workspace
ENTRYPOINT ["code-server", "--bind-addr", "0.0.0.0:8080", "--auth", "none", "--disable-workspace-trust", "--disable-telemetry", "--disable-update-check", "--disable-proxy", "--user-data-dir", "/opt/stackquest/data", "--extensions-dir", "/opt/stackquest/extensions"]
CMD ["/workspace"]
