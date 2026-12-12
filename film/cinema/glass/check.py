"""Verifică texturile din build/screens și pregătește planșe pentru control vizual."""

from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

BUILD = Path(__file__).resolve().parents[1] / "build"
PHONES = ("start", "wait", "relay", "received", "taken", "second")
MONITORS = ("desk", "assigned")
BACKGROUND = "#353951"


def read(name, size, mode="RGB"):
    with Image.open(BUILD / "screens" / f"{name}.png") as image:
        assert (image.format, image.size, image.mode) == ("PNG", size, mode), name
        return image.copy()


def check_button(image, x, y, fill):
    # Marginile suprafeței de culoare uniformă, prin centrul butonului. Ignoră textul din interior.
    xs = [i for i in range(x - 280, x + 281) if image.getpixel((i, y)) == fill]
    ys = [i for i in range(y - 90, y + 91) if image.getpixel((x, i)) == fill]
    assert xs and ys
    assert abs(min(xs) + max(xs) - 2 * x) <= 1
    assert abs(min(ys) + max(ys) - 2 * y) <= 1


def proofs(phones, monitors, mark):
    output = BUILD / "glass-check"
    output.mkdir(exist_ok=True)
    mask = Image.new("L", (600, 1200))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 599, 1199), 60, fill=255)
    sheet = Image.new("RGB", (960, 1240), BACKGROUND)
    for i, name in enumerate(PHONES):
        tile = Image.new("RGB", mask.size, BACKGROUND)
        tile.paste(phones[name], mask=mask)
        sheet.paste(tile.resize((300, 600), Image.Resampling.LANCZOS),
                    (10 + 320 * (i % 3), 10 + 620 * (i // 3)))
    sheet.save(output / "telefoane.png")

    sheet = Image.new("RGB", (740, 930), BACKGROUND)
    for i, name in enumerate(MONITORS):
        sheet.paste(monitors[name].resize((720, 450), Image.Resampling.LANCZOS), (10, 10 + 460 * i))
    sheet.save(output / "dispecerat.png")
    canvas = Image.new("RGB", mark.size, "#0d1026")
    canvas.paste(mark, mask=mark.getchannel("A"))
    canvas.save(output / "simbol.png")


def main():
    phones = {name: read(name, (600, 1200)) for name in PHONES}
    monitors = {name: read(name, (1440, 900)) for name in MONITORS}
    mark = read("mark", (512, 512), "RGBA")
    assert mark.getchannel("A").getextrema() == (0, 255)
    assert mark.getpixel((0, 0))[3] == 0 and mark.getpixel((256, 256))[3] == 255

    check_button(phones["start"], 300, 800, (255, 102, 78))
    check_button(monitors["desk"], 380, 720, (255, 248, 233))

    # Telefonul B are aspectul stării de primire a lui A, cu alt indicativ.
    diff = ImageChops.difference(phones["received"], phones["second"])
    assert diff.getbbox() and diff.crop((0, 0, 600, 170)).getbbox() is None
    assert diff.crop((144, 0, 600, 1200)).getbbox() is None
    assert diff.crop((0, 280, 600, 1200)).getbbox() is None
    for name, left, right in (("wait", False, False), ("received", True, False),
                              ("second", True, False), ("taken", True, True)):
        # Eșantioane din discurile de confirmare, în afara bifelor.
        for x, active, rgb in ((155, left, (81, 237, 219)), (445, right, (157, 247, 179))):
            assert phones[name].getpixel((x, 981)) == (rgb if active else (13, 16, 38)), name

    diff = ImageChops.difference(monitors["desk"], monitors["assigned"])
    assert diff.crop((0, 300, 720, 900)).getbbox()
    assert diff.crop((720, 300, 1440, 900)).getbbox() is None
    proofs(phones, monitors, mark)
    print("9 PNG verificate. Doar A are ambele bife. Panoul B este identic în ambele cadre.")


if __name__ == "__main__":
    main()
