#!/usr/bin/env python3
"""Run the Voost UI test on a fresh iPhone simulator. Requires Xcode 27.2."""

import argparse
import json
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

IOS = Path(__file__).resolve().parents[1]
NAME = "VoostUITests"
# Original 18, two ways to send, five Orbită states per phone, two direct sends after reset.
EXPECTED_CAPTURES = 18 + 2 + 5 * 2 + 2


def prepare(work):
    """Edit only a disposable copy. Keep the app target and web resources intact."""
    ios = work / "ios"
    project = ios / "Voost.xcodeproj"
    shutil.copytree(IOS / project.name, project, ignore=shutil.ignore_patterns("xcuserdata"))
    shutil.copytree(IOS / "Voost", ios / "Voost")
    for part in ("Relay", "Network"):
        (ios / part).mkdir()
        for source in (IOS / part).glob("*.swift"):
            shutil.copy2(source, ios / part)
    shutil.copytree(IOS.parent / "web", work / "web")
    shutil.copy2(IOS / "UITests" / f"{NAME}.swift", ios)

    pbx = project / "project.pbxproj"
    data = plistlib.loads(subprocess.check_output(["plutil", "-convert", "xml1", "-o", "-", pbx]))
    objects = data["objects"]
    root = objects[data["rootObject"]]
    app = next(t for t in root["targets"] if objects[t]["name"] == "Voost")

    def add(isa, **fields):
        key = f"F{len(objects):023X}"
        if key in objects:
            raise ValueError(f"Duplicate project identifier {key}")
        objects[key] = dict(isa=isa, **fields)
        return key

    source = add("PBXFileReference", path=f"{NAME}.swift", sourceTree="SOURCE_ROOT",
                 lastKnownFileType="sourcecode.swift")
    product = add("PBXFileReference", path=f"{NAME}.xctest", sourceTree="BUILT_PRODUCTS_DIR",
                  explicitFileType="wrapper.cfbundle", includeInIndex="0")
    objects[root["mainGroup"]]["children"].append(source)
    objects[root["productRefGroup"]]["children"].append(product)
    sources = add("PBXSourcesBuildPhase", files=[add("PBXBuildFile", fileRef=source)],
                  buildActionMask="2147483647", runOnlyForDeploymentPostprocessing="0")
    proxy = add("PBXContainerItemProxy", containerPortal=data["rootObject"], proxyType="1",
                remoteGlobalIDString=app, remoteInfo="Voost")
    dependency = add("PBXTargetDependency", target=app, targetProxy=proxy)
    settings = dict(GENERATE_INFOPLIST_FILE="YES", PRODUCT_NAME="$(TARGET_NAME)",
                    PRODUCT_BUNDLE_IDENTIFIER="ro.voost.rescuemesh.uitests",
                    SWIFT_VERSION="5.0", TARGETED_DEVICE_FAMILY="1", TEST_TARGET_NAME="Voost",
                    IPHONEOS_DEPLOYMENT_TARGET="17.0")
    configs = add("XCConfigurationList", defaultConfigurationName="Debug",
                  buildConfigurations=[add("XCBuildConfiguration", name="Debug", buildSettings=settings)])
    target = add("PBXNativeTarget", name=NAME, productName=NAME, productReference=product,
                 productType="com.apple.product-type.bundle.ui-testing", dependencies=[dependency],
                 buildConfigurationList=configs, buildPhases=[sources], buildRules=[])
    root["targets"].append(target)
    root["attributes"].setdefault("TargetAttributes", {})[target] = {"TestTargetID": app}
    pbx.write_bytes(plistlib.dumps(data))

    scheme = project / "xcshareddata/xcschemes/Voost.xcscheme"
    tree = ET.parse(scheme)
    entry = ET.SubElement(tree.find("BuildAction/BuildActionEntries"), "BuildActionEntry",
                          buildForTesting="YES", buildForRunning="NO", buildForProfiling="NO",
                          buildForArchiving="NO", buildForAnalyzing="NO")
    test = ET.SubElement(tree.find("TestAction/Testables"), "TestableReference", skipped="NO")
    for node in (entry, test):
        ET.SubElement(node, "BuildableReference", BuildableIdentifier="primary",
                      BlueprintIdentifier=target, BuildableName=f"{NAME}.xctest",
                      BlueprintName=NAME, ReferencedContainer="container:Voost.xcodeproj")
    tree.write(scheme, encoding="utf-8", xml_declaration=True)
    return project


def run(work, output):
    project = prepare(work)
    result = output / "Voost.xcresult"
    simctl = ["xcrun", "simctl"]
    device = subprocess.check_output(simctl + [
        "create", f"Voost-{work.name}", "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
        "com.apple.CoreSimulator.SimRuntime.iOS-27-2"], text=True).strip()
    try:
        print(f"Simulator temporar {device}", flush=True)
        subprocess.run(["xcodebuild", "test", "-jobs", "2", "-quiet", "-project", project, "-scheme", "Voost",
                        "-destination", f"platform=iOS Simulator,id={device}",
                        "-derivedDataPath", work / "DerivedData", "-resultBundlePath", result,
                        "-parallel-testing-enabled", "NO"], check=True)
    finally:
        subprocess.run(simctl + ["shutdown", device], check=False, stderr=subprocess.DEVNULL)
        subprocess.run(simctl + ["delete", device], check=True)

    tool = ["xcrun", "xcresulttool"]
    summary = json.loads(subprocess.check_output(tool + ["get", "test-results", "summary", "--path", result]))
    (output / "summary.json").write_text(json.dumps(summary, indent=2))
    if summary["passedTests"] != 1 or summary["totalTestCount"] != 1:
        raise RuntimeError(summary)
    subprocess.run(tool + ["export", "attachments", "--path", result,
                           "--filter", "*.png", "--output-path", work / "export"], check=True)
    captures = output / "captures"
    captures.mkdir()
    manifest = json.loads((work / "export/manifest.json").read_text())
    for test in manifest:
        for shot in test["attachments"]:
            name = Path(shot["suggestedHumanReadableName"]).name.split("_")[0]
            if name[:2].isdigit():
                shutil.copyfile(work / "export" / shot["exportedFileName"], captures / f"{name}.png")
    count = len(list(captures.glob("*.png")))
    if count != EXPECTED_CAPTURES:
        raise RuntimeError(f"Proba celor două telefoane a exportat {count} capturi din {EXPECTED_CAPTURES}")
    print(f"OK · {NAME} · {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New directory for the xcresult and screenshots")
    output = parser.parse_args().output.resolve()
    output.mkdir()
    with tempfile.TemporaryDirectory(prefix="voost-ui-") as directory:
        run(Path(directory), output)
