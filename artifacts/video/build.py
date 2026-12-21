"""Montage de la vidéo de présentation à partir des captures authentiques (artifacts/video/raw/).

    python3 artifacts/video/build.py

Prérequis : ffmpeg et ffprobe (avec libass). Aucune dépendance Python externe.
Entrées  : raw/<scène>/frames.json + images (produits par capture.mjs).
Sorties  : legal-evidence-graph-indabax.mp4, legal-evidence-graph-indabax.srt, thumbnail.png, timeline.json.

Le montage suit les instants réellement observés pendant la capture (marqueurs) : les attentes
(contrôle de la question, génération par le modèle) sont accélérées et signalées « accéléré ».
"""
from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
RAW = HERE / "raw"
WORK = HERE / "work"
FONTS = HERE / "fonts"
FPS = 30
OUT_MP4 = HERE / "legal-evidence-graph-indabax.mp4"
OUT_SRT = HERE / "legal-evidence-graph-indabax.srt"
OUT_THUMB = HERE / "thumbnail.png"
MAX_SECONDS = 180.0


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def duration(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         check=True, capture_output=True, text=True).stdout
    return float(out.strip())


# --------------------------------------------------------------------------- 1. Scènes à 30 i/s
def scene_video(name: str) -> tuple[Path, dict]:
    """Vidéo à cadence constante d'une scène (chaque image tenue jusqu'à la suivante) et ses marqueurs (s)."""
    data = json.loads((RAW / name / "frames.json").read_text("utf-8"))
    frames, marks = data["frames"], data["marks"]
    t0 = frames[0]["t"]
    lines = ["ffconcat version 1.0"]
    for i, f in enumerate(frames):
        nxt = frames[i + 1]["t"] if i + 1 < len(frames) else max(marks["end"], f["t"] + 0.1)
        lines += [f"file '{(RAW / name / f['file']).as_posix()}'", f"duration {max(nxt - f['t'], 0.001):.4f}"]
    lines.append(f"file '{(RAW / name / frames[-1]['file']).as_posix()}'")
    lst = WORK / f"{name}.ffconcat"
    lst.write_text("\n".join(lines), "utf-8")
    out = WORK / f"scene-{name}.mp4"
    if not out.exists():
        run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
             "-vf", f"fps={FPS},scale=1920:1080:flags=lanczos,format=yuv420p",
             "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-f", "mp4", str(out) + ".part"])
        Path(str(out) + ".part").replace(out)  # écriture atomique : pas de fichier tronqué si interruption
    rel = {k: v - t0 for k, v in marks.items()}
    return out, rel


# --------------------------------------------------------------------------- 2. Montage (plans)
class Shot:
    def __init__(self, scene: str, start: float, end: float, fast: bool = False, crop: tuple | None = None):
        self.scene, self.start, self.end, self.fast, self.crop = scene, start, end, fast, crop
        self.speed = 1.0

    @property
    def src(self) -> float:
        return max(self.end - self.start, 0.1)

    @property
    def dur(self) -> float:
        return self.src / self.speed


def seq(scene: str, *points: tuple[float, str]) -> list[Shot]:
    """Plans successifs d'une scène. points = (instant, mode) ; mode « n » (vitesse normale) ou « f » (accéléré)
    s'applique jusqu'au point suivant, le dernier point marque la fin. Un point qui ne suit pas le précédent
    (événement plus rapide que prévu) ne crée pas de plan : il remplace seulement le mode du point précédent."""
    pts: list[tuple[float, str]] = []
    for t, mode in points:
        t = max(t, 0.0)
        if pts and t <= pts[-1][0] + 0.25:
            pts[-1] = (pts[-1][0], mode)
            continue
        pts.append((t, mode))
    return [Shot(scene, a, b, fast=(mode == "f")) for (a, mode), (b, _) in zip(pts, pts[1:])]


def fit(shots: list[Shot], target: float) -> None:
    """Ajuste les vitesses pour que le segment dure `target` : les plans « fast » absorbent l'écart."""
    normal = [s for s in shots if not s.fast]
    fast = [s for s in shots if s.fast]
    normal_total = sum(s.src for s in normal)
    if fast:
        room = target - normal_total
        min_fast = 1.4 * len(fast)
        if room < min_fast:  # resserrer légèrement les plans à vitesse normale
            factor = normal_total / max(target - min_fast, 1.0)
            for s in normal:
                s.speed = min(max(factor, 1.0), 1.35)
            room = target - sum(s.dur for s in normal)
        src_fast = sum(s.src for s in fast)
        for s in fast:
            share = max(room * s.src / src_fast, 1.2)
            s.speed = max(s.src / share, 1.0)
    else:
        speed = normal_total / target
        for s in normal:
            s.speed = min(max(speed, 0.75), 1.35)


def render_shot(i: int, shot: Shot, scenes: dict) -> Path:
    src, _ = scenes[shot.scene]
    out = WORK / f"shot-{i:02d}.mp4"
    vf = [f"trim=start={shot.start:.3f}:end={shot.end:.3f}", "setpts=PTS-STARTPTS"]
    if shot.speed != 1.0:
        vf.append(f"setpts=PTS/{shot.speed:.4f}")
    if shot.crop:
        x, y, w, h = shot.crop
        vf.append(f"crop={w}:{h}:{x}:{y},scale=1920:1080:flags=lanczos")
    vf += [f"fps={FPS}", "format=yuv420p"]
    run(["ffmpeg", "-y", "-i", str(src), "-vf", ",".join(vf), "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "16",
         "-r", str(FPS), str(out)])
    return out


# --------------------------------------------------------------------------- 3. Textes (sous-titres)
def ass_time(t: float) -> str:
    cs = int(round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def srt_time(t: float) -> str:
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def ass_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("{", "(").replace("}", ")")


def main() -> None:
    if shutil.which("ffmpeg") is None:
        raise SystemExit("ffmpeg introuvable")
    WORK.mkdir(exist_ok=True)
    FONTS.mkdir(exist_ok=True)
    fs_dir = ROOT / "web-ui/node_modules/@fontsource-variable"
    for f in ("source-sans-3/files/source-sans-3-latin-wght-normal.woff2", "source-sans-3/files/source-sans-3-latin-ext-wght-normal.woff2"):
        if (fs_dir / f).exists():
            shutil.copy(fs_dir / f, FONTS / Path(f).name)

    names = [p.name for p in RAW.iterdir() if (p / "frames.json").exists()]
    scenes = {n: scene_video(n) for n in names}
    m = {n: rel for n, (_, rel) in scenes.items()}
    injection_blocked = "injection" in m and "bloque" in m["injection"]

    # Segments : (titre de section, plans, durée visée, textes) ; "card" = carton titre (texte déjà à l'écran)
    seg = []
    seg.append(dict(key="accroche", card=True, target=13.0, shots=[Shot("accroche", 0.2, m["accroche"]["end"] - 0.2)], texts=[
        "Une IA répond à une question de droit du travail.",
        "D’où vient sa réponse ?",
        "Sans preuve visible, une réponse juridique est difficile à contrôler.",
    ]))
    a = m["accueil"]
    seg.append(dict(key="presentation", title="Legal Evidence Graph", target=18.0,
                    shots=[Shot("accueil", a["page"] + 0.3, a["end"])], texts=[
        "Voici Legal Evidence Graph : la recherche en droit du travail sénégalais.",
        "Sa règle : pas de preuve, pas de réponse.",
        "Un profil simple pour le grand public…",
        "… et un profil expert pour les agents du ministère du Travail.",
    ]))
    d = m["duree"]
    seg.append(dict(key="question", title="1 · Les preuves d’abord", target=27.0, top_until=5.5, shots=seq(
        "duree", (d["submit"] - 3.4, "n"), (d["submit"] + 1.6, "f"), (d["evidence"], "n"), (d["evidence"] + 6.0, "f"),
        (d["result"] - 0.8, "n"), (d["result"] + 4.0, "end"),
    ), texts=[
        "Question : quelle est la durée légale du travail par semaine ?",
        "Avant toute synthèse, l’outil affiche le dossier de preuves…",
        "… les articles retrouvés, avec leur document et leur page.",
        "La synthèse arrive ensuite, rédigée par le modèle à partir de ces seuls extraits.",
    ]))
    seg.append(dict(key="details", title="2 · Des sources vérifiables", target=20.0,
                    shots=[Shot("duree", d["result"] + 4.0, d["end"])], texts=[
        "L’article 241 apparaît, page 66, avec son statut : à vérifier.",
        "Chaque citation est recherchée mot pour mot dans le texte source.",
        "Ce contrôle ne valide ni l’interprétation, ni le statut du texte.",
        "Un texte plus ancien, possiblement abrogé, est signalé en rouge.",
    ]))
    p = m["pdf"]
    seg.append(dict(key="pdf", title="3 · Le document source", target=15.0,
                    shots=[Shot("pdf", max(p["click"] - 1.2, 0.0), p["end"])], texts=[
        "« Voir dans le texte » ouvre le document source, à la page de l’article.",
        "Certains documents sont des scans : leur texte se relit sur la page d’origine.",
    ]))
    r = m["rupture"]
    rupture_shots = seq("rupture", (r["submit"] - 5.6, "n"), (r["submit"] + 1.4, "f"), (r["evidence"], "n"),
                        (r["evidence"] + 5.0, "f"), (r["result"], "n"), (r["end"], "end"))
    seg.append(dict(key="graphe", title="4 · Les liens entre articles", target=31.0, top_until=7.0, shots=rupture_shots, texts=[
        "Le droit se lit rarement article par article.",
        "Pour la rupture du contrat, le graphe ajoute les dispositions liées.",
        "Ici, l’article 166 renvoie à l’article 149, avec la phrase qui crée ce lien.",
        "Les liens détectés automatiquement restent marqués « à vérifier ».",
    ]))
    t = m["tva"]
    refus_shots = seq("tva", (t["submit"] - 2.6, "n"), (t["submit"] + 1.0, "f"), (t["refus"], "n"), (t["end"], "end"))
    refus_texts = ["Question hors corpus : le taux de TVA.", "Aucune preuve dans le corpus : aucune réponse juridique."]
    if injection_blocked:
        j = m["injection"]
        refus_shots += seq("injection", (j["submit"] - 3.4, "n"), (j["submit"] + 1.0, "f"), (j["bloque"], "n"), (j["end"], "end"))
        refus_texts.append("Une demande qui tente de contourner les règles est bloquée.")
    seg.append(dict(key="refus", title="5 · Pas de preuve, pas de réponse", target=24.0 if injection_blocked else 15.0,
                    top_until=99.0, shots=refus_shots, texts=refus_texts))
    seg.append(dict(key="chiffres", card=True, target=16.0, shots=[Shot("chiffres", 0.2, m["chiffres"]["end"] - 0.2)], texts=[
        "Le corpus actuel : 6 documents, 1 426 articles, 382 relations détectées.",
        "Relations extraites automatiquement ; certaines restent à vérifier.",
        "Un document est hors périmètre du droit du travail.",
    ]))
    seg.append(dict(key="fin", card=True, target=9.5, shots=[Shot("fin", 0.2, m["fin"]["end"] - 0.2)], texts=[
        "Legal Evidence Graph. Pas de preuve, pas de réponse.",
        "Information juridique — pas un conseil juridique.",
    ]))

    # Rendu des plans
    shot_files, timeline, cursor = [], [], 0.0
    for s in seg:
        fit(s["shots"], s["target"])
        s["start"] = cursor
        for sh in s["shots"]:
            f = render_shot(len(shot_files), sh, scenes)
            d_real = duration(f)
            shot_files.append(f)
            timeline.append(dict(segment=s["key"], scene=sh.scene, src=[round(sh.start, 2), round(sh.end, 2)],
                                 speed=round(sh.speed, 2), start=round(cursor, 2), duration=round(d_real, 2), fast=sh.fast))
            if sh.fast and sh.speed >= 1.5:
                s.setdefault("fast_spans", []).append((cursor, cursor + d_real, sh.speed))
            cursor += d_real
        s["end"] = cursor

    concat = WORK / "shots.ffconcat"
    concat.write_text("ffconcat version 1.0\n" + "\n".join(f"file '{f.as_posix()}'" for f in shot_files), "utf-8")
    montage = WORK / "montage.mp4"
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat), "-c", "copy", str(montage)])
    total = duration(montage)

    # Sous-titres : chaque texte occupe une part du segment proportionnelle à sa longueur
    events, srt = [], []
    for s in seg:
        span = s["end"] - s["start"]
        weights = [max(len(t), 24) for t in s["texts"]]
        t0 = s["start"] + (0.3 if not s.get("card") else 0.0)
        usable = span - (0.6 if not s.get("card") else 0.2)
        for text, w in zip(s["texts"], weights):
            d_txt = usable * w / sum(weights)
            a_, b_ = t0, t0 + d_txt - 0.15
            srt.append((a_, b_, text))
            if not s.get("card"):
                style = "Haut" if s.get("top_until") and (a_ - s["start"]) < s["top_until"] else "Sous"
                events.append(f"Dialogue: 0,{ass_time(a_)},{ass_time(b_)},{style},,0,0,0,,{ass_escape(text)}")
            t0 += d_txt
        if s.get("title"):
            events.append(f"Dialogue: 1,{ass_time(s['start'] + 0.1)},{ass_time(s['end'] - 0.1)},Section,,0,0,0,,{ass_escape(s['title'])}")
        for (fa, fb, sp) in s.get("fast_spans", []):
            events.append(f"Dialogue: 2,{ass_time(fa)},{ass_time(fb)},Label,,0,0,0,,accéléré ×{sp:.0f}")

    ass = WORK / "sous-titres.ass"
    ass.write_text("\n".join([
        "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, "
        "ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        "Style: Sous,Source Sans 3,52,&H00FFFFFF,&H00FFFFFF,&H263C2113,&H263C2113,1,0,0,0,100,100,0,0,3,16,0,2,220,220,56,1",
        "Style: Haut,Source Sans 3,52,&H00FFFFFF,&H00FFFFFF,&H263C2113,&H263C2113,1,0,0,0,100,100,0,0,3,16,0,8,220,220,150,1",
        "Style: Section,Source Sans 3,34,&H00FFFFFF,&H00FFFFFF,&H003B5D0B,&H003B5D0B,1,0,0,0,100,100,0,0,3,11,0,7,52,52,44,1",
        "Style: Label,Source Sans 3,30,&H003C2113,&H003C2113,&H00F1F8FB,&H00F1F8FB,1,0,0,0,100,100,0,0,3,9,0,9,52,52,44,1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", *events, ""]), "utf-8")

    # Export final : sous-titres incrustés + piste audio silencieuse (compatibilité des lecteurs)
    run(["ffmpeg", "-y", "-i", str(montage), "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
         "-vf", f"ass={ass.as_posix()}:fontsdir={FONTS.as_posix()},scale=out_range=tv,format=yuv420p", "-color_range", "tv", "-map", "0:v", "-map", "1:a", "-shortest",
         "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "18", "-r", str(FPS), "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-movflags", "+faststart", str(OUT_MP4)])

    OUT_SRT.write_text("\n".join(f"{i}\n{srt_time(a_)} --> {srt_time(b_)}\n{text}\n" for i, (a_, b_, text) in enumerate(srt, 1)), "utf-8")

    # Miniature : image réelle (alerte et citations de la réponse) + titre
    thumb_t = next((x["start"] + 2.5 for x in timeline if x["segment"] == "details"), total / 2)  # alerte rouge + points d'attention
    thumb_ass = WORK / "miniature.ass"
    thumb_ass.write_text("\n".join([
        "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1280", "PlayResY: 720", "ScaledBorderAndShadow: yes", "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, "
        "ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        "Style: T,Source Sans 3,64,&H00FFFFFF,&H00FFFFFF,&H003B5D0B,&H003B5D0B,1,0,0,0,100,100,0,0,3,18,0,1,48,48,48,1",
        "Style: S,Source Sans 3,34,&H003C2113,&H003C2113,&H00F1F8FB,&H00F1F8FB,1,0,0,0,100,100,0,0,3,10,0,7,48,48,40,1",
        "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
        "Dialogue: 0,0:00:00.00,0:00:05.00,T,,0,0,0,,Pas de preuve, pas de réponse.",
        "Dialogue: 0,0:00:00.00,0:00:05.00,S,,0,0,0,,Legal Evidence Graph — IndabaX Sénégal 2026", ""]), "utf-8")
    frame = WORK / "miniature-source.png"
    run(["ffmpeg", "-y", "-ss", f"{thumb_t:.2f}", "-i", str(montage), "-frames:v", "1", "-vf", "scale=1280:720:flags=lanczos", str(frame)])
    run(["ffmpeg", "-y", "-i", str(frame), "-vf", f"ass={thumb_ass.as_posix()}:fontsdir={FONTS.as_posix()}", "-frames:v", "1", str(OUT_THUMB)])

    final = duration(OUT_MP4)
    (HERE / "timeline.json").write_text(json.dumps(dict(duree_totale=round(final, 2), injection_bloquee_observee=injection_blocked,
                                                       segments=[{k: s[k] for k in ("key", "start", "end")} for s in seg],
                                                       plans=timeline), ensure_ascii=False, indent=1), "utf-8")
    print(f"Vidéo : {OUT_MP4} — {final:.1f} s ({len(shot_files)} plans)")
    if final > MAX_SECONDS:
        raise SystemExit(f"ERREUR : {final:.1f} s > {MAX_SECONDS} s")


if __name__ == "__main__":
    main()
