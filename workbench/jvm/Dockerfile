# Shared by the images with Java. The Java extension brings its own Java, 134 MB: here it uses the one of the system.
FROM workbench-base
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends openjdk-21-jdk-headless maven \
    && rm -rf /var/lib/apt/lists/* /var/cache/debconf/*-old /var/log/* /usr/lib/jvm/java-21-openjdk-*/jmods \
    && ln -s /usr/lib/jvm/java-21-openjdk-* /opt/java
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension redhat.java@1.59.0 --install-extension vscjava.vscode-java-debug@0.60.1 \
      --install-extension vscjava.vscode-java-test@0.47.0 --install-extension vscjava.vscode-maven@0.45.3 \
    && rm -rf /tmp/setup /opt/stackquest/extensions/redhat.java-*/jre && chown -R coder:coder /opt/stackquest/extensions
