from PIL import Image, ImageDraw, ImageFont

im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_profile.png').convert('RGB')
im2 = im.resize((im.width * 2, im.height * 2))
d = ImageDraw.Draw(im2, 'RGBA')
try:
    font = ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf', 20)
except Exception:
    font = None
for x in range(0, im.width, 50):
    d.line([(x * 2, 0), (x * 2, im2.height)], fill=(255, 60, 60, 95) if x % 100 == 0 else (120, 160, 255, 45), width=2 if x % 100 == 0 else 1)
    if x % 100 == 0:
        d.text((x * 2 + 3, 4), str(x), fill=(200, 0, 0, 255), font=font)
for y in range(0, im.height, 50):
    d.line([(0, y * 2), (im2.width, y * 2)], fill=(255, 60, 60, 95) if y % 100 == 0 else (120, 160, 255, 45), width=2 if y % 100 == 0 else 1)
    if y % 100 == 0:
        d.text((4, y * 2 + 2), str(y), fill=(200, 0, 0, 255), font=font)
im2.save(r'D:\7Art\shptz\_work\refs\user_side_grid.png')
print('saved', im2.size)
