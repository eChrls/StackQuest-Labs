# C# and .NET (lab 15).
FROM mcr.microsoft.com/dotnet/sdk:10.0.405 AS sdk
# Left out: F#, the .NET Framework test host, the code formatter, the translations of the tool messages and
# dotnet-user-jwts, which carries a library with a known vulnerability (CVE-2026-128145).
RUN cd /usr/share/dotnet/sdk/*/ \
    && rm -rf FSharp Sdks/Microsoft.NET.Sdk.FSharp TestHostNetFramework DotnetTools/dotnet-format DotnetTools/dotnet-user-jwts \
    && find /usr/share/dotnet/sdk -name '*.resources.dll' -delete

FROM workbench-base
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends libicu76 \
    && rm -rf /var/lib/apt/lists/* /var/cache/debconf/*-old /var/log/*
COPY --from=sdk /usr/share/dotnet /usr/share/dotnet
RUN ln -s /usr/share/dotnet/dotnet /usr/local/bin/dotnet
# No telemetry, no first-run messages, and nothing that needs the network: the audit of packages would.
# The build output goes outside the workspace, so that it is not part of the learner's changes.
ENV DOTNET_ROOT=/usr/share/dotnet \
    DOTNET_CLI_TELEMETRY_OPTOUT=1 \
    DOTNET_NOLOGO=1 \
    DOTNET_GENERATE_ASPNET_CERTIFICATE=false \
    DOTNET_ADD_GLOBAL_TOOLS_TO_PATH=false \
    DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE=1 \
    NUGET_PACKAGES=/opt/stackquest/modules/lab-15/nuget \
    NuGetAudit=false \
    ArtifactsPath=/tmp/stackquest/artifacts \
    VSTEST_ARTIFACTS_DIRECTORY=/tmp/stackquest/testresults
USER coder
# Packages of the exercises: sessions restore from this folder and download nothing.
# The restore is done on the same paths as in a session and its result (in ArtifactsPath) stays in the image,
# so that the editor understands the project as soon as it opens, before anything is built.
COPY --chown=coder:coder lab-15-dotnet-backend/src/Library.Api/Library.Api.csproj lab-15-dotnet-backend/src/Library.Api/packages.lock.json /workspace/src/Library.Api/
COPY --chown=coder:coder lab-15-dotnet-backend/tests/Library.Tests/Library.Tests.csproj lab-15-dotnet-backend/tests/Library.Tests/packages.lock.json /workspace/tests/Library.Tests/
RUN dotnet restore --locked-mode /workspace/tests/Library.Tests \
    && find /workspace -mindepth 1 -delete && rm -rf /tmp/NuGetScratch* ~/.local/share/NuGet
# C# in the editor: the open build of the C# extension (MIT) with the OmniSharp server (MIT) and the netcoredbg debugger (MIT).
# Microsoft's C# Dev Kit is only licensed for Visual Studio Code. The extension would download OmniSharp on first use, so it
# goes in here; the Microsoft components that it also ships (their Roslyn server, XAML and Blazor tools) are removed.
# Its dependency on the .NET install tool (MIT) is pinned as well.
RUN set -eu; \
    case "$(dpkg --print-architecture)" in \
      amd64) platform=linux-x64; ext=18a4d1596add3361f2805f49ec3cf503cbda8c1c32a68cacfa1d26f4ebd637da; omni=b1a8c1df228893c7c1842721b6155b2240b91438e857d822c7fa5fbdc04f527a ;; \
      arm64) platform=linux-arm64; ext=17696b9095783ce1b188cf6d69fabdb0eb98076398adebe25d1c635844d086c7; omni=ab4ef2c639ef0a116bf85335563693dc7c5b911357b21cbcfabb81aa2e44c8c1 ;; \
      *) echo "Unsupported architecture" >&2; exit 1 ;; \
    esac; \
    fetch() { curl -fsSL -o "/tmp/$1" "$2/$1" && echo "$3  /tmp/$1" | sha256sum -c -; }; \
    fetch ms-dotnettools.vscode-dotnet-runtime-3.2.0.vsix https://open-vsx.org/api/ms-dotnettools/vscode-dotnet-runtime/3.2.0/file a4cff5409f66e3827ee2c6a727ae59382290a182a653ca0f9ac97c63536ee541; \
    fetch "muhammad-sammy.csharp-11.10.5-ga83ff0cc93@$platform.vsix" "https://open-vsx.org/api/muhammad-sammy/csharp/$platform/11.10.5-ga83ff0cc93/file" "$ext"; \
    fetch "omnisharp-$platform.zip" https://github.com/OmniSharp/omnisharp-roslyn/releases/download/v2.0.0 "$omni"; \
    for vsix in /tmp/ms-dotnettools.*.vsix /tmp/muhammad-sammy.*.vsix; do \
      code-server --extensions-dir /opt/stackquest/extensions --user-data-dir /tmp/setup --install-extension "$vsix"; \
    done; \
    csharp="$(echo /opt/stackquest/extensions/muhammad-sammy.csharp-*)"; \
    rm -rf "$csharp/.roslyn" "$csharp/.roslynDevKit" "$csharp/.xamlTools" "$csharp/.vswebassemblybridge"; \
    mkdir -p "$csharp/.omnisharp/2.0.0"; \
    unzip -q "/tmp/omnisharp-$platform.zip" -d "$csharp/.omnisharp/2.0.0"; \
    touch "$csharp/.omnisharp/2.0.0/install.Lock"; \
    # There are no Razor pages, and without its server the extension warns on every start.
    grep -q 'Cannot load Razor OmniSharp' "$csharp/dist/extension.js"; \
    sed -i -E "s/la\(fC,fC\.l10n\.t\(\"Cannot load Razor OmniSharp[^\"]*\",o\)\)/void 0/" "$csharp/dist/extension.js"; \
    ! grep -q 'Cannot load Razor OmniSharp' "$csharp/dist/extension.js"; \
    rm -rf /tmp/setup /tmp/*.vsix /tmp/*.zip
USER root
COPY workbench/common/extension /usr/lib/code-server/lib/vscode/extensions/stackquest
COPY workbench/common/settings.json workbench/common/setup.sh /tmp/
RUN sh /tmp/setup.sh
# The project is already restored: the extension does not have to offer it, nor to add debug files to the workspace.
RUN node -e 'const fs = require("fs"); for (const file of ["Machine", "User"].map((d) => `/opt/stackquest/data/${d}/settings.json`)) fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file)), "csharp.suppressDotnetRestoreNotification": true, "csharp.suppressBuildAssetsNotification": true }, null, 2))'
USER coder
