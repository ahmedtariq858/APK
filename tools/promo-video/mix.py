"""Trim the recording, add the music (faded in/out, a little under the picture) -> MP4 for YouTube/Facebook.
Usage: python3 mix.py <timing.json from record.js> <music.wav> <out.mp4>"""
import json, subprocess, sys
timing, music, out = sys.argv[1:4]
t = json.load(open(timing))
start = t['introAt']
length = t['total'] - start
fade = 3.0
subprocess.run([
    'ffmpeg', '-y', '-loglevel', 'error',
    '-ss', f'{start:.2f}', '-t', f'{length:.2f}', '-i', t['file'], '-i', music,
    '-filter_complex',
    f'[0:v]fade=t=in:st=0:d=0.8,fade=t=out:st={length - 1.2:.2f}:d=1.2,format=yuv420p[v];'
    f'[1:a]atrim=0:{length:.2f},afade=t=in:st=0:d=1.5,afade=t=out:st={length - fade:.2f}:d={fade},volume=0.85[a]',
    '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-r', '30',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], check=True)
print('wrote', out, f'{length:.1f}s')
