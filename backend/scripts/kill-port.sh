#!/bin/bash
# Script to kill process on port 5000 (or specified port)

PORT=${1:-5000}

echo "🔍 Checking for processes on port $PORT..."

PID=$(lsof -ti:$PORT 2>/dev/null)

if [ -z "$PID" ]; then
  echo "✅ Port $PORT is free"
  exit 0
fi

echo "⚠️  Found process(es) on port $PORT: $PID"
echo "🛑 Killing process(es)..."
kill -9 $PID 2>/dev/null

sleep 1

# Verify
if lsof -ti:$PORT >/dev/null 2>&1; then
  echo "❌ Failed to kill process on port $PORT"
  exit 1
else
  echo "✅ Port $PORT is now free"
  exit 0
fi
