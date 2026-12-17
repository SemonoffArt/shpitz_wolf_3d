from PIL import Image, ImageDraw, ImageFont
im = Image.open(r'D:\7Art\shptz\_work\refs\user_side_profile_new.png').convert('RGB')
s = 2
im2 = im.resize((im.width * s, im.height * s), Image.LANCZOS)
d = ImageDraw.Draw(im2, 'RGBA')
f = ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf', 18)
for x in range(0, im.width, 25):
    major = x % 50 == 0
    d.line([(x * s, 0), (x * s, im2.height)], fill=(255, 40, 40, 150) if major else (255, 160, 40, 60), width=2 if major else 1)
    if major:
        d.text((x * s + 2, 2), str(x), fill=(255, 255, 0, 255), font=f)
for y in range(0, im.height, 25):
    major = y % 50 == 0
    d.line([(0, y * s), (im2.width, y * s)], fill=(40, 220, 255, 150) if major else (40, 180, 255, 60), width=2 if major else 1)
    if major:
        d.text((2, y * s + 1), str(y), fill=(255, 255, 0, 255), font=f)
im2.save(r'D:\7Art\shptz\_work\refs\user_side_profile_new_grid.png')
print('saved', im2.size)
