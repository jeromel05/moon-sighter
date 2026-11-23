#!/bin/bash
# downloads every chunk: Overpass (with backoff) and three Berlin WFS layers
cd "$(dirname "$0")/raw"
for k in $(cat ../chunks.txt); do
  i=0; for u in $(cat u_$k.txt); do i=$((i+1)); n=(x alkis street park); f=${n[$i]}_$k.json
    [ -s $f ] || curl -s -m 300 -A "moon-spots-app/0.1" "$u" -o $f -w "$f %{http_code} %{size_download}\n"; done
  f=osm_$k.json; w=10
  for t in 1 2 3 4 5 6 7 8; do
    if [ -s $f ] && head -c 20 $f | grep -q '{'; then break; fi
    c=$(curl -s -m 300 -A "moon-spots-app/0.1" --data-urlencode "data@q_$k.txt" https://overpass-api.de/api/interpreter -o $f -w "%{http_code}")
    echo "$f try $t -> $c $(wc -c < $f)"; [ "$c" = 200 ] && break; rm -f $f; sleep $w; w=$((w*2)); done
  sleep 5
done
echo ALL DONE
