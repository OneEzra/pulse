#!/bin/zsh
cd "${0:A:h}" || exit 1
echo 'Pulse runs locally. Close this window to stop the server.'
python3 -m http.server 8123 --bind 127.0.0.1 &
server=$!
trap 'kill "$server" 2>/dev/null' EXIT
sleep 1
open http://127.0.0.1:8123/
wait "$server"
