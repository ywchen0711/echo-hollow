"""Paints the game's art on this machine's GPU with an open model (Animagine XL 4.0, through diffusers):
the floor the echoes reveal, the thing glimpsed in the dark, the title and one picture per chapter card.

    C:/sdenv/Scripts/python tools/art.py [names]      -> assets/<name>.webp (skips what exists)
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps
sys.path.insert(0, 'C:/LongmenTactics/tools')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets')
NEG = ('1girl, 1boy, people, character, anime face, text, signature, watermark, lowres, worst quality, low quality, blurry, '
       'bright colors, colorful, cheerful, sunlight, daylight, cute')
DARK = 'horror, dark, gloomy, ominous, desaturated, eerie, film grain, masterpiece, high score, absurdres'
ART = {
    'floor': ('no humans, seamless texture, flat stone pavement seen from directly above, square flagstones, cracks, dark stains, '
              'scratches, grime, even lighting, no shadows, ' + DARK, 1024, 1024),
    'thing': ('no humans, monster, pale emaciated creature, long thin limbs, crawling on all fours, no face, open mouth, '
              'black background, rim light, ' + DARK, 1024, 1024),
    'title': ('no humans, scenery, abandoned stone corridor descending into darkness, faint cold light, mist, wet walls, '
              'one door far away, ' + DARK, 1216, 832),
    'card1': ('no humans, scenery, stone stairs leading down into pitch darkness, old lantern on the ground, ' + DARK, 1216, 832),
    'card2': ('no humans, scenery, flooded underground cistern, stone pillars, black water, ripples, ' + DARK, 1216, 832),
    'card3': ('no humans, scenery, dark empty stone room, something huge curled in the corner, shadow, breathing, ' + DARK, 1216, 832),
    'card4': ('no humans, still life, small stones on a dark wet floor, dim light, ' + DARK, 1216, 832),
    'card5': ('no humans, scenery, old rusted iron door with a heavy lock, chains, dark corridor, ' + DARK, 1216, 832),
    'card6': ('no humans, scenery, rotten wooden floorboards, broken planks, dark hall, dust, ' + DARK, 1216, 832),
    'card7': ('no humans, scenery, many dark silhouettes standing in shallow black water, fog, ' + DARK, 1216, 832),
    'card8': ('no humans, scenery, an open door at the end of a dark tunnel, faint grey light beyond, rain, ' + DARK, 1216, 832),
}


def seamless(im):
    """Mirror the picture into a 2 x 2 block: it tiles without seams (the repeat is too dim to notice in the dark)."""
    w, h = im.size
    out = Image.new('RGB', (w * 2, h * 2))
    out.paste(im, (0, 0)); out.paste(ImageOps.mirror(im), (w, 0)); out.paste(ImageOps.flip(im), (0, h)); out.paste(ImageOps.flip(ImageOps.mirror(im)), (w, h))
    return out


def main():
    import torch
    from ai_art import pipe
    names = sys.argv[1].split(',') if len(sys.argv) > 1 else list(ART)
    os.makedirs(OUT, exist_ok=True)
    todo = [n for n in names if not os.path.exists(os.path.join(OUT, n + '.webp'))]
    if not todo:
        return
    P = pipe(False)
    for n in todo:
        pr, w, h = ART[n]
        g = torch.Generator('cuda').manual_seed(7)
        im = P(prompt=pr, negative_prompt=NEG, width=w, height=h, num_inference_steps=30, guidance_scale=6, generator=g).images[0]
        im.save(os.path.join(ROOT, 'tools', f'_raw_{n}.png'))
        if n == 'floor':
            im = seamless(ImageOps.autocontrast(im.convert('L'), cutoff=1).convert('RGB').resize((384, 384), Image.LANCZOS))
        elif n == 'thing':
            # the creature on black: its brightness becomes its opacity, so it rises out of the dark
            g2 = im.convert('L')
            alpha = g2.point(lambda v: max(0, min(255, (v - 18) * 3)))
            im = im.convert('RGBA'); im.putalpha(alpha.filter(ImageFilter.GaussianBlur(1)))
            im = im.resize((512, 512), Image.LANCZOS)
        else:
            im = im.resize((w * 3 // 4, h * 3 // 4), Image.LANCZOS)
        im.save(os.path.join(OUT, n + '.webp'), quality=82, method=6)
        print(n, flush=True)


if __name__ == '__main__':
    main()
