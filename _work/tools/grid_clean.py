from PIL import Image, ImageDraw, ImageFont

im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_clean.png').convert('RGB')
scale = 2
im2 = im.resize((im.width * scale, im.height * scale))
d = ImageDraw.Draw(im2, 'RGBA')
font = ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf', 22)
for x in range(0, im.width, 25):
    major = x % 50 == 0
    if x % 25 == 0:
        d.line([(x * scale, 0), (x * scale, im2.height)], fill=(255, 50, 50, 100) if major else (120, 160, 255, 40), width=2 if major else 1)
        if major:
            d.text((x * scale + 2, 3), str(x), fill=(200, 0, 0, 255), font=font)
for y in range(0, im.height, 25):
    major = y % 50 == 0
    if major:
        d.line([(0, y * scale), (im2.width, y * scale)], fill=(255, 50, 50, 100), width=2)
        d.text((3, y * scale + 1), str(y), fill=(200, 0, 0, 255), font=font)
im2.save(r'D:\7Art\shptz\_work\refs\user_side_clean_grid.png')
print('saved', im2.size)
