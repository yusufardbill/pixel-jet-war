import numpy as np
from PIL import Image, ImageDraw
d=np.load('pb_parts.npy',allow_pickle=True).item(); Q=d['Q']; bgm=d['bgm']
skin=Q[0][33,31].copy(); lash=np.array([10,8,14])
def isskin(c): return c[0]>170 and c[0]-c[2]>30
def blink(fr):
  fr=fr.copy()
  for (xa,xb) in ((20,29),(37,46)):
    for y in range(31,37):
      for x in range(xa,xb+1):
        if not isskin(fr[y,x]): fr[y,x]=skin
  # closed lid: gentle arc, thicker at outer corners
  for x in range(21,28): fr[35,x]=lash
  fr[34,20]=lash; fr[34,28]=lash; fr[33,20]=lash
  for x in range(39,46): fr[35,x]=lash
  fr[34,38]=lash; fr[34,46]=lash; fr[33,46]=lash
  return fr
frames=[*Q, blink(Q[0])]
h,w,_=Q[0].shape
sheet=np.zeros((h,w*len(frames),4),'uint8')
for i,fr in enumerate(frames):
  sheet[:,i*w:(i+1)*w,:3]=fr; sheet[:,i*w:(i+1)*w,3]=np.where(bgm,0,255)
Image.fromarray(sheet).save('pixelbyte.png')
big=Image.fromarray(sheet).resize((w*len(frames)*6,h*6),Image.NEAREST)
chk=Image.new('RGBA',big.size,(70,160,90,255)); chk.alpha_composite(big); chk.save('pixelbyte_preview.png')
# zoom on blink eyes
z=Image.fromarray(frames[3][26:41,18:48].astype('uint8')).resize((30*24,15*24),Image.NEAREST); z.save('blink_zoom.png')
print(sheet.shape)
