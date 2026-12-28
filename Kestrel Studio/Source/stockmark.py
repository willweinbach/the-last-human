"""Draw silk-screened Code 39 stock codes in physical units.

The centre is on the substrate plane. Two narrow modules make a wide
element, with a ten-module clear margin on both ends. The face is the
outward normal of the labelled stock and X or Z stays upright in plan.
"""
# Cross-checked against the published narrow/wide arrangement in ZXing Code39Reader.
patterns=dict(zip('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-*',
    (52,289,97,352,49,304,112,37,292,100,
     265,73,328,25,280,88,13,268,76,28,
     259,67,322,19,274,82,7,262,70,22,
     385,193,448,145,400,208,133,148)))
def runs(p,width):
 assert 0<len(p)<20 and '*' not in p
 code='*'+p+'*'
 w=width/(len(code)*13-1+20)
 cursor=10*w-width*.5
 for c in code:
  word=patterns[c];assert bin(word).count('1')==3
  for bit in range(9):
   span=w*(2 if word & (256>>bit) else 1)
   if bit%2==0:yield cursor+span*.5,span
   cursor+=span
  cursor+=w
 assert abs(cursor+9*w-width*.5)<1e-10

def stamp(a,p,x,y,z,width,height,m,face='-y',th=.000068):
 sign=-1 if face[0]=='-' else 1
 d=sign*.346*th
 for u,s in runs(p,width):
  if face[-1]=='y':a.box(x-sign*u,y+d,z,s,th,height,m)
  elif face[-1]=='x':a.box(x+d,y+sign*u,z,th,s,height,m)
  elif face[-1]=='z':a.box(x+sign*u,y,z+d,s,height,th,m)
  else:raise ValueError(face)

