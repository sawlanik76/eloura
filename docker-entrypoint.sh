#!/bin/sh
set -e

mkdir -p /app/data /app/uploads/products /app/uploads/reviews

# Persist SQLite database inside the Docker /app/data volume automatically
ln -sf /app/data/eloura.db /app/prisma/dev.db
npx prisma db push --skip-generate

echo "Starting Eloura production server on port ${PORT:-3000}..."
exec npx tsx server.ts
