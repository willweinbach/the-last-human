set -eo pipefail
for t in "$@";do
 python src/negative.py "$t" "$((t+1))" | production/render 1920 24 "$t" "$((t+1))" | ffmpeg -loglevel error -f rawvideo -pix_fmt rgba -s 1920x1080 -i - -vf scale=800:450 -frames:v 1 -y "production/proof$t.png"
done
