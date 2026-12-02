"""Build the promo MP4: Full-HD frames from record.js (screencast, each with its time) + the music.
Usage: python3 mix.py <timing.json from record.js> <music.wav> <out.mp4> [crf]"""
import json, os, subprocess, sys
timing, music, out = sys.argv[1:4]
crf = sys.argv[4] if len(sys.argv) > 4 else '17'
t = json.load(open(timing))
start, end = t['introAt'], t['endAt']
frames = [f for f in t['frames'] if f['ts'] < end]
# The screencast only sends a frame when the picture changes: each frame lasts until the next one.
first = max([i for i, f in enumerate(frames) if f['ts'] <= start] or [0])
frames = frames[first:]
lst = os.path.join(os.path.dirname(os.path.abspath(timing)), 'frames.txt')
with open(lst, 'w') as fh:
    for i, f in enumerate(frames):
        a = max(f['ts'], start)
        b = frames[i + 1]['ts'] if i + 1 < len(frames) else end
        fh.write(f"file '{f['file']}'\nduration {max(0.001, b - a):.4f}\n")
    fh.write(f"file '{frames[-1]['file']}'\n")  # concat demuxer: repeat the last file so its duration counts
length = end - start
fade = 3.0
subprocess.run([
    'ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-i', music,
    '-filter_complex',
    f'[0:v]fps=30,scale=1920:1080:flags=lanczos,fade=t=in:st=0:d=0.8,fade=t=out:st={length - 1.2:.2f}:d=1.2,format=yuv420p[v];'
    f'[1:a]atrim=0:{length:.2f},afade=t=in:st=0:d=1.5,afade=t=out:st={length - fade:.2f}:d={fade},volume=0.85[a]',
    '-map', '[v]', '-map', '[a]', '-t', f'{length:.2f}',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-level', '4.2',
    '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out], check=True)
print('wrote', out, f'{length:.1f}s from {len(frames)} frames')
