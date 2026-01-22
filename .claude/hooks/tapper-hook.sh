#!/bin/bash
# Agent Tapper Hook - Shell version (uses curl, more portable)
# Sends tool events to the Tapper game via HTTP POST

TAPPER_URL="${TAPPER_URL:-http://localhost:3001/event}"

# Read JSON from stdin
INPUT=$(cat)

# Extract tool name using basic parsing (works without jq)
TOOL=$(echo "$INPUT" | grep -o '"tool_name"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/')

if [ -z "$TOOL" ]; then
    TOOL=$(echo "$INPUT" | grep -o '"tool"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/')
fi

# Send to Tapper (timeout after 1 second, fail silently)
curl -s -X POST "$TAPPER_URL" \
    -H "Content-Type: application/json" \
    -d "{\"type\":\"tool_invoked\",\"source\":\"hook\",\"tool\":\"$TOOL\",\"task\":{\"name\":\"$TOOL\",\"id\":$(date +%s%N)}}" \
    --connect-timeout 1 \
    --max-time 1 \
    > /dev/null 2>&1 &

# Don't wait - let it run in background
exit 0
