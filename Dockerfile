FROM python:3.11-slim

WORKDIR /app

# Install Node.js to build the Vite frontend production bundle
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    nodejs \
    npm \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Build React + Vite frontend
COPY frontend/package*.json ./frontend/
RUN npm --prefix frontend ci
COPY frontend ./frontend
RUN npm --prefix frontend run build

# Install Python FastAPI + LangGraph + ChromaDB dependencies
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend

WORKDIR /app/backend
ENV HOST=0.0.0.0
ENV PORT=8001
ENV NEXUS_DATA_DIR=/tmp/nexus_data
EXPOSE 8001

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8001}"]
