FROM node:22-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/ .
RUN npm install --no-audit --no-fund --include=optional --no-save @fontsource-variable/archivo@5 @fontsource/courier-prime@5 @rollup/rollup-linux-x64-gnu@4.62.2 @esbuild/linux-x64@0.27.3 && node fonts.cjs && npm run build
FROM python:3.12-slim
WORKDIR /game
COPY requirements-runtime.txt .
RUN pip install --no-cache-dir -r requirements-runtime.txt
COPY backend backend
COPY --from=ui /ui/dist frontend/dist
ENV PORT=8000
USER 10001
CMD ["sh","-c","exec python -m uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT --workers 1 --ws-max-size 4096"]
