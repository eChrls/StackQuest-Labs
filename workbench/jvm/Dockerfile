# Shared by the images with Java. The Java extension brings its own Java and needs it: it does not run with the Java 21 of the exercises.
FROM workbench-base
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends openjdk-21-jdk-headless maven \
    && rm -rf /var/lib/apt/lists/* /var/cache/debconf/*-old /var/log/* /usr/lib/jvm/java-21-openjdk-*/jmods
RUN code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup \
      --install-extension redhat.java@1.59.0 --install-extension vscjava.vscode-java-debug@0.60.1 \
      --install-extension vscjava.vscode-java-test@0.47.0 --install-extension vscjava.vscode-maven@0.45.3 \
    && rm -rf /tmp/setup && chown -R coder:coder /opt/stackquest/extensions
