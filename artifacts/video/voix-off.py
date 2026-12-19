"""Voix off française de la vidéo de présentation, calée sur les sous-titres existants.

    <venv>/bin/python artifacts/video/voix-off.py --voice <dossier>/fr_FR-siwis-medium.onnx

Moteur : Piper (synthèse locale, aucun service externe), voix « siwis » (français, féminine).
Une phrase par sous-titre, posée au début du sous-titre ; si une phrase dépasse son créneau, son débit est
légèrement accéléré (au plus ×1,2). Le texte dit est celui des sous-titres ; seules quelques graphies guident la
prononciation (nom anglais du projet, sigle « TVA ») et « IA » est dit « intelligence artificielle ».
Sortie : artifacts/video/voix-off.wav (48 kHz, mono, 16 bits), de la durée exacte de la vidéo, et
voix-off-placement.json (instant, durée et débit de chaque phrase).
La vidéo et les sous-titres ne sont pas modifiés par ce script.
"""
import argparse
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np
from piper import PiperVoice, SynthesisConfig

HERE = Path(__file__).resolve().parent
SRT = HERE / 'legal-evidence-graph-indabax.srt'
VIDEO = HERE / 'legal-evidence-graph-indabax-sans-voix.mp4'
OUT = HERE / 'voix-off.wav'
PLACEMENT = HERE / 'voix-off-placement.json'

BASE_SCALE = 1.06   # débit posé (1,0 = débit natif de la voix ; plus grand = plus lent)
MIN_SCALE = 0.945   # accélération maximale tolérée (×1,12)
LEAD = 0.08         # la voix démarre juste après l'apparition du sous-titre
GAP = 0.12          # silence minimal avant la phrase suivante
TAIL = 0.35         # silence final avant la fin de la vidéo
EARLY = 0.3         # une phrase trop longue peut démarrer un peu avant son sous-titre…
SPILL = 0.6         # …et empiéter un peu sur le sous-titre suivant (qui est alors décalé d'autant)

# Prononciation uniquement (le texte affiché ne change pas)
SPOKEN = [
    (r'\bUne IA\b', 'Une intelligence artificielle'),
    (r'Legal Evidence Graph', 'Ligueul Évidence Graf'),
    (r'\bTVA\b', 'T V A'),
    (r'1 426', '1426'),
    (r'—', ':'),
    (r'…', ''),
]


def spoken(text: str) -> str:
    for pat, rep in SPOKEN:
        text = re.sub(pat, rep, text)
    return re.sub(r'\s+', ' ', text).strip()


def parse_srt(path: Path):
    cues = []
    for block in path.read_text('utf-8').strip().split('\n\n'):
        lines = block.strip().split('\n')
        a, b = lines[1].split(' --> ')
        t = lambda s: int(s[:2]) * 3600 + int(s[3:5]) * 60 + int(s[6:8]) + int(s[9:12]) / 1000
        cues.append({'start': t(a), 'end': t(b), 'text': ' '.join(lines[2:])})
    return cues


def duration(path: Path) -> float:
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], capture_output=True, text=True)
    return float(out.stdout)


def synth(voice: PiperVoice, text: str, scale: float) -> np.ndarray:
    chunks = [c.audio_float_array for c in voice.synthesize(text, syn_config=SynthesisConfig(length_scale=scale))]
    audio = np.concatenate(chunks) if chunks else np.zeros(0, np.float32)
    # retire les silences de bord (seuil bas) pour caler précisément la phrase
    idx = np.flatnonzero(np.abs(audio) > 0.01)
    return audio[max(idx[0] - 200, 0): idx[-1] + 400] if idx.size else audio


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--voice', required=True)
    args = ap.parse_args()
    voice = PiperVoice.load(args.voice)
    sr = voice.config.sample_rate
    total = duration(VIDEO)
    cues = parse_srt(SRT)
    track = np.zeros(int(round(total * sr)), np.float32)
    placed = []
    prev_end = 0.0
    for i, cue in enumerate(cues):
        last = i + 1 >= len(cues)
        next_start = total - TAIL if last else cues[i + 1]['start']
        start = max(cue['start'] + LEAD, prev_end + GAP)
        limit = next_start - GAP
        text = spoken(cue['text'])
        scale = BASE_SCALE
        audio = synth(voice, text, scale)
        if len(audio) / sr > limit - start:
            # Phrase longue : démarrage un peu plus tôt (si la voix précédente est finie) et léger empiètement
            start = max(cue['start'] - EARLY, prev_end + GAP)
            limit = next_start - GAP + (0 if last else SPILL)
            if len(audio) / sr > limit - start:
                scale = max(MIN_SCALE, BASE_SCALE * (limit - start) / (len(audio) / sr) * 0.985)
                audio = synth(voice, text, scale)
        dur = len(audio) / sr
        fade = int(0.012 * sr)
        if len(audio) > 2 * fade:
            audio[:fade] *= np.linspace(0, 1, fade)
            audio[-fade:] *= np.linspace(1, 0, fade)
        a = int(round(start * sr))
        track[a: a + len(audio)] += audio[: max(0, len(track) - a)]
        prev_end = start + dur
        placed.append({'sous_titre': i + 1, 'texte': cue['text'], 'dit': text, 'debut': round(start, 3), 'fin': round(start + dur, 3),
                       'limite': round(limit, 3), 'debit': round(BASE_SCALE / scale, 3), 'deborde': round(max(0.0, start + dur - limit), 3)})
    # niveau : gain fixe (pas de compression) ; crête à -0,5 dBFS avant filtrage, environ -16 LUFS en sortie
    peak = float(np.max(np.abs(track))) or 1.0
    track *= 10 ** (-0.5 / 20) / peak
    raw = HERE / 'voix-off-brute.wav'
    with wave.open(str(raw), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(track, -1, 1) * 32767).astype('<i2').tobytes())
    # 48 kHz (rééchantillonnage soxr), filtre des graves parasites
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af',
                    'highpass=f=70,aresample=48000:resampler=soxr',
                    '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', '-t', f'{total:.3f}', str(OUT)], check=True)
    raw.unlink()
    PLACEMENT.write_text(json.dumps({'duree_video': total, 'moteur': 'Piper (local)', 'voix': Path(args.voice).stem, 'phrases': placed},
                                    ensure_ascii=False, indent=1), 'utf-8')
    over = [p for p in placed if p['deborde'] > 0]
    print(f'{len(placed)} phrases, voix {duration(OUT):.2f} s pour une vidéo de {total:.2f} s ; '
          f'débit max ×{max(p["debit"] for p in placed):.2f} ; débordements : {len(over)}')
    for p in over:
        print('  déborde', p)


if __name__ == '__main__':
    main()
