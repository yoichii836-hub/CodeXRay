FROM node:22.23.4-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm install --global npm@10.9.9 --no-audit --no-fund \
    && npm ci --no-audit --no-fund
COPY frontend/ ./
COPY backend/app/core/execution/execution_tracer.py /app/backend/app/core/execution/execution_tracer.py
RUN npm run build \
    && mkdir -p dist/pyodide \
    && cp node_modules/pyodide/pyodide.js node_modules/pyodide/pyodide.asm.mjs node_modules/pyodide/pyodide.asm.wasm node_modules/pyodide/python_stdlib.zip node_modules/pyodide/pyodide-lock.json dist/pyodide/

FROM python:3.12-slim
WORKDIR /app
ENV CODEXRAY_ORIGINS=* CODEXRAY_HOSTS=* PYTHONUNBUFFERED=1
COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt
COPY backend/ /app/backend/
COPY --from=frontend-build /app/frontend/dist/ /app/frontend/dist/
EXPOSE 3000
CMD ["sh", "-c", "uvicorn app.main:app --app-dir /app/backend --host 0.0.0.0 --port ${PORT:-3000}"]
