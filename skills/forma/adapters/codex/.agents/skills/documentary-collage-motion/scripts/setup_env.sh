#!/usr/bin/env bash
# Idempotent setup for documentary-collage-motion skill environment (.venv Python 3.12 + BiRefNet)
set -euo pipefail

PROJECT_DIR="${1:-.}"
VENV_DIR="${PROJECT_DIR}/.venv"

if [ ! -x "${VENV_DIR}/bin/python" ]; then
  if command -v uv >/dev/null 2>&1; then
    echo "[setup_env] Creating Python 3.12 venv via uv at ${VENV_DIR}..."
    uv venv "${VENV_DIR}" --python 3.12
    uv pip install --python "${VENV_DIR}/bin/python" \
      "rembg[cpu]" onnxruntime opencv-python-headless pillow numpy scipy scikit-image requests
  else
    echo "[setup_env] Creating venv via python3 at ${VENV_DIR}..."
    python3 -m venv "${VENV_DIR}"
    "${VENV_DIR}/bin/pip" install --upgrade pip
    "${VENV_DIR}/bin/pip" install \
      "rembg[cpu]" onnxruntime opencv-python-headless pillow numpy scipy scikit-image requests
  fi
fi

"${VENV_DIR}/bin/python" -c "
import rembg, onnxruntime, cv2, scipy, skimage, requests
print('[setup_env] Providers:', onnxruntime.get_available_providers())
print('[setup_env] Environment ready.')
"

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "[setup_env] WARNING: ffmpeg not found on PATH (install with: brew install ffmpeg)" >&2
  exit 1
fi
