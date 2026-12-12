from PIL import Image, ImageDraw
from pathlib import Path
import random
out = Path("outputs/pilot-load")
out.mkdir(parents=True,exist_ok=True)
rng = random.Random(42)
slide = Image.frombytes("L",(1280,720),rng.randbytes(1280*720)).point(lambda v: 200+v//6)
ImageDraw.Draw(slide).text((100,100),"SOIL CLASS TEST",fill=0)
slide.save(out/"slide.jpg",quality=72)
for i in range(300):
    img = Image.new("RGBA",(960,540))
    draw = ImageDraw.Draw(img)
    for j in range(30):
        draw.line([(rng.randrange(960),rng.randrange(540)) for _ in range(4)],fill=rng.choice(["red","green","blue"]),width=5)
    img.save(out/f"{i}.png")
print((out/"slide.jpg").stat().st_size,(out/"0.png").stat().st_size)
