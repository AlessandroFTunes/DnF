#!/bin/sh
# `bun dev`: sobe a API local e o Postgres (Docker), o DM-Control (Vite) e o Expo. O DM-Control para quando o Expo fecha.
# Argumentos extras vão para o `expo start` (ex.: `bun dev --web`). As regras (/srd) vêm pela API local: ponha o token
# do Cloudflare Access no .env da raiz (DND_API_ACCESS_ID/_SECRET) ou use a 5e-FastAPI local (perfil `dnd` do compose).
set -eu
cd "$(dirname "$0")/.."
docker compose up -d --wait api

# NAS_DIR: a mesma pasta que a API lê (compose: ./core/nas). Dentro do DM-Control o Vite barraria o /nas/.
(cd apps/web/DM-Control && API_URL=${API_URL:-http://127.0.0.1:3000} NAS_DIR=${NAS_DIR:-../../../core/nas} exec bun run dev) &
web=$!
trap 'kill $web 2>/dev/null' EXIT INT TERM

cd apps/mobile && bun expo start "$@"
