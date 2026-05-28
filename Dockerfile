# Build React Frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Build Python Monolith
FROM python:3.11-slim
WORKDIR /app

# Install standard build requirements if any python packages need them
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy built frontend assets from builder stage
COPY --from=frontend-builder /app/dist ./dist

# Copy backend code and other essential files
COPY server.py ./
COPY .env.example ./.env

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000

CMD ["python", "server.py"]
