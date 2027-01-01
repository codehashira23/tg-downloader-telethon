"""Generate crisp multi-resolution Shelfline icons matching ShelflineLogo.tsx."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent / "assets"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def render_icon(size: int = 1024) -> Image.Image:
    s = size / 32.0
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded dark obsidian tile (#0E1015) with subtle hairline border
    draw.rounded_rectangle(
        [0, 0, size - 1, size - 1],
        radius=8 * s,
        fill=(14, 16, 21, 255),
    )

    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rounded_rectangle(
        [round(0.75 * s), round(0.75 * s), size - 1 - round(0.75 * s), size - 1 - round(0.75 * s)],
        radius=7.25 * s,
        outline=(255, 255, 255, 28),
        width=max(1, round(0.45 * s)),
    )

    # Top bar: accent indigo + teal signal dot/bar
    od.rounded_rectangle(
        [7 * s, 9 * s, 19 * s, 11.6 * s],
        radius=1.3 * s,
        fill=(94, 106, 210, 255),
    )
    od.rounded_rectangle(
        [21 * s, 9 * s, 25 * s, 11.6 * s],
        radius=1.3 * s,
        fill=(45, 212, 191, 255),
    )

    # Middle bar: crisp primary ink (92%)
    od.rounded_rectangle(
        [7 * s, 14.7 * s, 25 * s, 17.3 * s],
        radius=1.3 * s,
        fill=(244, 245, 247, 235),
    )

    # Bottom bar: muted secondary ink (42% alpha-composited over #0E1015)
    od.rounded_rectangle(
        [7 * s, 20.4 * s, 21.5 * s, 23.0 * s],
        radius=1.3 * s,
        fill=(244, 245, 247, 107),
    )
    return Image.alpha_composite(img, overlay)


def main() -> None:
    master = render_icon(1024)
    png_256 = master.resize((256, 256), Image.Resampling.LANCZOS)
    png_256.save(OUT_DIR / "shelfline.png")
    master.save(
        OUT_DIR / "shelfline.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated {OUT_DIR / 'shelfline.png'} and {OUT_DIR / 'shelfline.ico'}")


if __name__ == "__main__":
    main()
