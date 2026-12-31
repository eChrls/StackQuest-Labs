#!/bin/sh
# StackQuest for macOS and Linux. Run "sh stackquest.sh" to open its menu. It needs Docker and installs nothing else.
# "sh stackquest.sh play", "download", "update" and "stop" skip the menu.
set -u
image=ghcr.io/echrls/stackquest-labs
name=stackquest

problem() { printf '\n  %s\n' "$1" >&2; }
has_image() { docker image inspect "$1" >/dev/null 2>&1; }
answers() { curl -fs -m 3 "http://127.0.0.1:$1/" 2>/dev/null | grep -q '<title>[^<]*StackQuest'; }
# Port of the StackQuest that this menu started, if it is running.
running_port() { docker port "$name" 17300/tcp 2>/dev/null | sed -n '1s/.*://p'; }

# Leaves Docker running, or explains what is missing.
need_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    problem 'Docker is not installed. StackQuest needs it: https://docs.docker.com/get-started/get-docker/'
    return 1
  fi
  docker info >/dev/null 2>&1 && return
  if [ "$(uname)" != Darwin ] || ! open -a Docker 2>/dev/null; then
    problem 'Docker does not answer. Start it and try again. On Linux, your user also needs permission to use it.'
    return 1
  fi
  printf '\n  Starting Docker. The first time it may ask you to accept its terms.'
  tries=0
  while [ $tries -lt 80 ]; do
    sleep 3
    printf .
    docker info >/dev/null 2>&1 && { echo; return; }
    tries=$((tries + 1))
  done
  echo
  problem 'Docker has not started. Look at its window, wait until it is ready and try again.'
  return 1
}

show() {
  printf '\n  StackQuest is ready: http://localhost:%s\n  You can close this window: StackQuest keeps running until you choose Stop.\n' "$1"
  [ -n "${STACKQUEST_NO_BROWSER:-}" ] && return
  if command -v xdg-open >/dev/null 2>&1; then xdg-open "http://localhost:$1" >/dev/null 2>&1
  elif command -v open >/dev/null 2>&1; then open "http://localhost:$1"
  fi
  return 0
}

play() {
  need_docker || return 1
  port=$(running_port)
  [ -n "$port" ] && { show "$port"; return; }
  port=${STACKQUEST_PORT:-17300}
  answers "$port" && { show "$port"; return; }
  if ! has_image "$image"; then
    printf '\n  Downloading StackQuest. Only the first time.\n\n'
    docker pull "$image" || { problem 'The download failed. Check your internet connection and try again.'; return 1; }
  fi
  mkdir -p "$HOME/StackQuest" || return 1
  # Rootless Docker has its socket somewhere else.
  socket=$(docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null | sed -n 's|^unix://||p')
  case "$(uname):$socket" in Linux:/run/user/*) ;; *) socket=/var/run/docker.sock ;; esac
  last=$((port + 10))
  while :; do
    message=$(docker run --detach --rm --name "$name" --security-opt label=disable -p "127.0.0.1:$port:17300" -e "STACKQUEST_PORT=$port" \
      -v "$socket:/var/run/docker.sock" -v stackquest-state:/state -v "$HOME/StackQuest:/attempts" "$image" 2>&1) && break
    # When the port is taken, Docker leaves the container created: it has to go before the next try.
    docker rm "$name" >/dev/null 2>&1
    case $message in
      *'already allocated'*|*'already in use'*|*'ports are not available'*) [ "$port" -lt "$last" ] || { problem "$message"; return 1; }; port=$((port + 1)) ;;
      *) problem "Docker could not start StackQuest: $message"; return 1 ;;
    esac
  done
  tries=0
  while [ $tries -lt 30 ]; do
    answers "$port" && { show "$port"; return; }
    sleep 1
    tries=$((tries + 1))
  done
  docker logs --tail 15 "$name"
  problem 'StackQuest does not answer. Its last messages are above.'
  return 1
}

stop() {
  [ -n "$(running_port)" ] || { printf '\n  StackQuest was not running from this menu.\n'; return; }
  docker stop "$name" >/dev/null || return 1
  printf '\n  Stopped. Your open exercises are kept.\n'
}

update() {
  need_docker || return 1
  was=$(running_port)
  docker pull "$image" || { problem 'The download failed. You keep the version you had.'; return 1; }
  [ -n "$was" ] || { printf '\n  StackQuest is up to date.\n'; return; }
  stop && play
}

# Tools of every language and the databases, so that no exercise has to download anything later.
download() {
  need_docker || return 1
  has_image "$image" || docker pull "$image" || { problem 'The download failed. Check your internet connection and try again.'; return 1; }
  tools=$(docker run --rm "$image" node bin/images.js list) || return 1
  databases=$(docker run --rm "$image" sh -c 'cat /repo/lab-*/exercises/*/exercise.yaml | sed -n s/^.*image:.//p | grep : | sort -u') || return 1
  failed=0
  while read -r what own published; do
    case $what in ''|base|jvm) continue ;; esac
    has_image "$own" || has_image "$published" && continue
    printf '\n  %s\n' "${published##*/}"
    docker pull "$published" </dev/null || failed=$((failed + 1))
  done <<LIST
$tools
$(for d in $databases; do echo "database $d $d"; done)
LIST
  [ $failed -eq 0 ] || { problem "$failed could not be downloaded. Try again: what is done is kept."; return 1; }
  printf '\n  Done: every exercise works without internet.\n'
}

case ${1:-} in
  play|download|update|stop) "$1"; exit ;;
  '') ;;
  *) echo 'Usage: sh stackquest.sh [play | download | update | stop]' >&2; exit 2 ;;
esac
while :; do
  printf '\n  StackQuest: practise coding interviews\n\n  1  Play\n  2  Download everything now, to play without internet (several GB)\n  3  Update\n  4  Stop\n  5  Exit\n\n  Choose a number and press Enter (Enter alone: Play): '
  read -r answer || exit 0
  case $answer in
    ''|1) play ;; 2) download ;; 3) update ;; 4) stop ;; 5) exit 0 ;;
    *) printf '\n  Write a number from 1 to 5.\n' ;;
  esac
done
