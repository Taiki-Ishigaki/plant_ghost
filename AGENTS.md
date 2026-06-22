# Project: deformable-observer

## Goal

Build a reusable research/prototype platform for observing deformable scenes.

The first MVP is an iPad Safari web app for plant observation:
- Show live camera video.
- Overlay the previous capture as a semi-transparent “ghost image”.
- Let the user align the current view by moving the iPad.
- Capture the current image.
- Send previous/current images to a local backend.
- Extract simple geometric changes.
- Generate a Japanese natural-language observation note from structured change events.

The broader direction is:
“変形する現場を観測するフィジカルAI”
for plants, ropes, nets, hoses, and other deformable field objects.

## Technology choices

Use:
- TypeScript + React + Vite for the frontend.
- Python + FastAPI for the backend.
- Python + OpenCV for early image-processing experiments.
- JSON schemas / Pydantic models for observation data.
- Rust later for reusable geometry/time-series/event extraction core.
- Ollama or another local LLM later for natural-language observation notes.

Do not start with SwiftUI, native iPad apps, or heavy ML models unless explicitly requested.

## Architecture

Use this structure:

```text
apps/ipad-web/
  React/Vite frontend for iPad Safari

server/
  FastAPI backend

python/observer/
  Python image-processing prototype package

schemas/
  shared observation/event schemas

crates/observer-core/
  future Rust core library

data/
  local captured images and sessions

