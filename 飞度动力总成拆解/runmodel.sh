set -e
cd "$(dirname "$0")"
mkdir -p work out
blender -b -t 8 -noaudio --factory-startup --python-exit-code 1 -P src/build.py >work/log 2>&1 || { tail -50 work/log; exit 1; }
grep -E 'objects|ready|total|Saved|ERROR|complete' work/log |tail -10
