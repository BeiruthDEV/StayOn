"""Junta as cenas gravadas em um MP4. Uso: python demo/build.py <pasta-das-cenas> <saida.mp4> cena1 cena2..."""

import json
import subprocess
import sys
from pathlib import Path

source, target, *scenes = sys.argv[1:]
lines: list[str] = ["ffconcat version 1.0"]
total = 0.0


def video_time(t: float, fast: list[dict]) -> float:
    """Converte a hora real em hora do vídeo, encolhendo as esperas marcadas."""
    saved = 0.0
    for f in fast:
        length, done = f["to"] - f["from"], min(max(t - f["from"], 0), f["to"] - f["from"])
        saved += done * (1 - f["seconds"] / length)
    return t - saved


for name in scenes:
    folder = (Path(source) / name).resolve()
    scene = json.loads((folder / "scene.json").read_text())
    frames = scene["frames"]
    times = [video_time(f["t"], scene["fast"]) for f in frames] + [video_time(scene["end"], scene["fast"])]
    for i, frame in enumerate(frames):
        duration = max(0.001, times[i + 1] - times[i])
        lines += [f"file '{folder / frame['file']}'", f"duration {duration:.4f}"]
        total += duration
lines.append(lines[-2])

listing = Path(source) / "frames.ffconcat"
listing.write_text("\n".join(lines))
subprocess.run(  # noqa: S603
    ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(listing)]  # noqa: S607
    + ["-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow"]
    + ["-crf", "23", "-movflags", "+faststart", target],
    check=True,
)
print(f"{target}: {total:.0f} s, {Path(target).stat().st_size / 1e6:.1f} MB")
