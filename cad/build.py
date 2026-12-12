"""Din rădăcina depozitului rulează python -m cad.build."""

import argparse
import subprocess
from collections import Counter
from pathlib import Path
from shutil import copyfile

from .controls import write_checks
from .drawing import check_plan, save_parcel, save_plan, schedule, study_plan
from .geo import parcel
from .model import EDITIONS, ROOT, SECTORS, SOURCES, Scene, assemble, dump, read
from .optics import audit
from .project import project, write_files
from .project.context import context, promenade
from .project.garden import controls as garden_check
from .project.garden import garden
from .project.geodesy import geographic, write_geographic
from .project.layout import ARCHIVES, export_layout, mapped
from .project.maps import paving_plan, source_plan
from .project.osm import paving_data, reference
from .project.plaza import estimate as plaza_check
from .project.sentinel import corners
from .project.studies import market_model, schedule_model, studies
from .project.zoning import zone_dxf, zone_model, zones

NOTICE = "Exercițiu · Reconstrucție estimativă · Fără utilizare în teren"
CREDIT = (
    "Voost Rescue Mesh · Radu și OpenAI Codex · Three.js r180 (MIT). "
    "© ESA WorldCover project 2021 v200 (CC BY 4.0). Contains modified Copernicus Sentinel data (2021) "
    "processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026). "
    "Repere © contributorii OpenStreetMap (ODbL 1.0). Proiect GRIDPOLIS, iunie 2026 · Arhi-Tem, martie 2026. "
    "Referințe publice Beach, Please! și NIBIRU, 2026. Geometrie locală interpretată."
)


STUDY_NAMES = {
    "site": "Context-cartografic",
    "bpmap": "Amplasare-BP",
    "nbmap": "Amplasare-NIBIRU",
    "zoning": "PUZ-interpretare",
    "garden": "Gradina-Arenei",
    "plaza": "Piateta-Space-Theater",
    "retail": "Magazin-studiu",
    "catalog": "Catalog-67-fara-amplasare",
}


def plaza_model(scene):
    source = scene if "com-cinema" in scene.groups else assemble(["commons"])
    output = Scene()
    from dataclasses import replace

    for name in ("com-inele", "com-cinema"):
        item = replace(source.groups[name], id=name.replace("com-", "piateta-"), sector="plaza")
        output.groups[item.id] = item
    return output


def step_worker(job):
    from .solids import inspect_step, save_step

    name, path, groups = job
    print("STEP", name, flush=True)
    metadata = save_step(groups, path)
    metadata["readback"] = inspect_step(path, metadata)
    print("OK", name, metadata["readback"]["solids"], flush=True)
    return name, metadata


def manifest(scene, layouts):
    info = project()
    basemap = reference(info)
    for way in basemap["ways"]:
        del way["stereo"]
    details = {
        k: s.describe()
        for k, s in {
            "site": context(),
            **layouts,
            "garden": garden(),
            "plaza": plaza_model(scene),
            "zoning": zone_model(),
            "catalog": schedule_model(),
            "retail": market_model(),
        }.items()
    }
    return {
        "satellite": corners(),
        "studies": details,
        "names": STUDY_NAMES,
        "project": info,
        "zoning": zones(info),
        "osm": basemap,
        "geodesy": geographic(info)[1],
        "editions": EDITIONS,
        "sectors": SECTORS,
        "groups": scene.describe(),
        "notice": NOTICE,
        "credit": CREDIT,
        "parcel": parcel(),
        "audit": audit(scene),
    }


def run(dir, sectors, targets, jobs=4):
    dir.mkdir(exist_ok=True, parents=True)
    s = assemble(sectors)
    master = s if tuple(sectors) == SOURCES else assemble()
    data = {k: mapped(k, master) for k in ARCHIVES}
    layouts = {k: model for k, (model, report) in data.items()}
    model = manifest(s, layouts)
    model["registration"] = {k: reg for k, (model, reg) in data.items()}
    info = model["project"]
    write_files(dir, info)
    d = dir / "Proiect"
    export_layout(d, model["registration"])
    write_geographic(d, info)
    paving_data(d, info)
    for file in ("osm.json", "sentinel.json", "sentinel.png"):
        copyfile(ROOT / "project" / file, d / file)
    dump(d / "interpretare-PUZ.json", model["zoning"])
    dump(d / "control-gradina.json", garden_check())
    dump(d / "control-piateta.json", {"arc_33": plaza_check(), "diagonala_33": plaza_check(length=32.05)})
    write_checks(s, model, d, layouts)
    dump(dir / "model.json", model)
    dump(dir / "control-optic.json", model["audit"])
    schedule(s, dir / "inventar.csv")
    report = {"all_groups": len(s.groups), "editions": {}}
    for ed in EDITIONS:
        groups = s.visible(ed)
        stats = {
            "groups": len(groups),
            "solids": sum(len(g.parts) for g in groups),
            "primitives": dict(Counter(p.kind for g in groups for p in g.parts)),
        }
        report["editions"][ed] = stats
        print(ed, stats, flush=True)
    if "viewer" in targets:
        subprocess.run(["node", ROOT / "viewer/build.mjs", dir], check=True)
    if "glb" in targets:
        subprocess.run(["node", ROOT / "viewer/glb.mjs", dir], check=True)
        for ed, stats in read(dir / "glb-check.json").items():
            expected = report["editions"].get(ed)
            if expected is None:
                gs = model["studies"][ed]
                expected = {"groups": len(gs), "solids": sum(len(g["parts"]) for g in gs)}
            if any(expected[key] != stats[key] for key in ("groups", "solids")):
                raise ValueError(f"Număr de corpuri GLB diferit în {ed}")
    if "dxf" in targets:
        cadastral = dir / "114172-Stereo70.dxf"
        save_parcel(cadastral)
        plans = {"114172": check_plan(cadastral)}
        plans["PUZ"] = zone_dxf(d / "PUZ-interpretare-Stereo70.dxf", info)
        for key, source in {
            **layouts,
            "garden": garden(),
            "plaza": plaza_model(s),
            "catalog": schedule_model(),
            "retail": market_model(),
        }.items():
            plans[key] = study_plan(d / (STUDY_NAMES[key] + ".dxf"), source, STUDY_NAMES[key])
        plans["paving"] = paving_plan(d / "Pavaj-OSM-Stereo70.dxf", info, reference(info))
        plans["DTAC"] = source_plan(d / "DTAC-Stereo70.dxf", info)
        plans["context"] = source_plan(d / "Context-local.dxf", info, reference(info), "local")
        for ed in EDITIONS:
            path = dir / (ed + ".dxf")
            save_plan(path, s, ed)
            plans[ed] = check_plan(path, s.visible(ed))
        dump(dir / "dxf-check.json", plans)
    if "step" in targets:
        from concurrent.futures import ProcessPoolExecutor
        from multiprocessing import get_context

        tasks = [(ed, dir / (ed + ".step"), s.visible(ed)) for ed in EDITIONS]
        for key, study in {
            **{STUDY_NAMES[k]: scene for k, scene in layouts.items()},
            **studies(),
            "Pavaj-OSM-local": promenade(),
            "Context-cartografic": context(),
            "PUZ-interpretare": zone_model(),
            STUDY_NAMES["garden"]: garden(),
            STUDY_NAMES["plaza"]: plaza_model(s),
        }.items():
            path = d / (key + ".step")
            tasks.append((key, path, study.visible("festival")))
        with ProcessPoolExecutor(max_workers=jobs, mp_context=get_context("spawn")) as pool:
            steps = dict(pool.map(step_worker, tasks))
        dump(dir / "step-check.json", steps)
    if "pdf" in targets:
        from .sheets import atlas

        atlas(s, dir / "Planse.pdf")
    dump(dir / "summary.json", report)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, default=ROOT / "build/Atlas")
    cli.add_argument("--sectors", nargs="+", choices=SOURCES, default=SOURCES)
    modes = ["viewer", "glb", "dxf", "step", "pdf"]
    cli.add_argument("--targets", nargs="+", choices=modes, default=modes)
    cli.add_argument("--jobs", type=int, choices=range(1, 9), default=4, help="procese STEP independente")
    args = cli.parse_args()
    if "sports" not in args.sectors:
        cli.error("Proba optică necesită sectorul sports")
    run(args.out.resolve(), args.sectors, args.targets, args.jobs)
