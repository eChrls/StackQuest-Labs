"""I1: the image identity produced by the pipeline. The workflow and Dockerfile are read, not executed."""
import re
import shlex

import yaml

from support import ROOT

SHAS = ("1111111111111111111111111111111111111111", "2222222222222222222222222222222222222222")


def workflow():
    return yaml.safe_load((ROOT / ".github/workflows/ci.yml").read_text())


def builds():
    """(context, tags, pushes, variables) of every image build in the workflow."""
    document = workflow()
    found = []
    for job in document["jobs"].values():
        for step in job.get("steps", []):
            variables = {**(document.get("env") or {}), **(job.get("env") or {}), **(step.get("env") or {})}
            options = step.get("with") or {}
            if str(step.get("uses", "")).startswith("docker/build-push-action@"):
                tags = [t for t in re.split(r"[\n,]+", str(options.get("tags", ""))) if t.strip()]
                pushes = str(options.get("push", False)).lower() != "false"
                found.append((str(options.get("context", ".")), tags, pushes, variables))
            for line in str(step.get("run", "")).replace("\\\n", " ").splitlines():
                if re.search(r"\bdocker (buildx )?build\b", line):
                    line = re.sub(r"\$\{\{\s*(.*?)\s*\}\}", r"${{\1}}", line)
                    words = shlex.split(line)
                    tags = [words[i + 1] for i, w in enumerate(words[:-1]) if w in ("-t", "--tag")]
                    found.append((words[-1], tags, "--push" in words, variables))
    assert found, "The workflow no longer builds an image"
    return found


def resolve(text, variables, sha):
    """The tag as GitHub would compute it for the commit `sha`."""
    github = {"github.sha": sha, "github.ref": "refs/heads/main", "github.ref_name": "main",
              "github.run_number": "7", "github.run_id": "700", "github.repository": "team/lab08"}

    def value(match):
        name = match.group(1).strip()
        if name.startswith("env."):
            return resolve(str(variables.get(name[4:], "")), variables, sha)
        return github.get(name, name)

    text = re.sub(r"\$\{\{(.*?)\}\}", value, text.strip())
    text = re.sub(r"\$\{?GITHUB_SHA(::?\d+(:\d+)?)?\}?", sha, text)
    return re.sub(r"\$\{?(\w+)\}?", lambda m: resolve(str(variables.get(m.group(1), m.group(0))), {}, sha), text)


def test_every_image_tag_identifies_the_commit():
    for _, tags, _, variables in builds():
        assert tags, "The image is built without a tag"
        for tag in tags:
            for sha in SHAS:
                resolved = resolve(tag, variables, sha)
                assert sha in resolved, f"For commit {sha[:7]} the image is tagged {resolved}"


def test_image_is_built_but_never_published():
    assert not any(pushes for _, _, pushes, _ in builds())
    text = (ROOT / ".github/workflows/ci.yml").read_text()
    assert "docker push" not in text and "aws-actions/" not in text and "docker/login-action" not in text


def test_build_uses_this_project():
    assert all(context == "." for context, _, _, _ in builds())
    dockerfile = (ROOT / "Dockerfile").read_text()
    assert "FROM " in dockerfile and "app" in dockerfile
