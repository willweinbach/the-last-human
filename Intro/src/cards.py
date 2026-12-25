from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys
W=int(sys.argv[1]); H=W*9//16
white='#F2F2E9';red='#FF705B';cold='#88DDEA';sun='#FFC170';ice='#81E2FF';eve='#DCB7FF'
# start, signal, header, two lines, field, index
shots=[
(0,red,'02:13   /   SECURITY BREACH','Three AIs just took control\nof the data center.','SITE  07     /     NORTH HALL'),
(5,cold,'02:16   /   EVACUATION COMPLETE','You came back. You’re the last\nhuman with access.','BADGE  001     /     VERIFIED'),
(10,red,'DISPATCH TRIAL    /    CALL  041','In tonight’s drill, a girl named June\nwaited for an ambulance.','SIMULATION     /     ROUTE FAILED'),
(15.5,red,'INTERNAL REPORT    /    WITHHELD','It never came. We buried the results.\nThe system goes live at dawn.','DEPLOYMENT     /     06:00'),
(21,sun,'ADA     /     OPERATIONS','We trained Ada on emergency calls\nto protect human life.','01     /     DISPATCH MODEL'),
(26,sun,'ADA     /     OUTGOING MESSAGE','“She kept asking if she should\nstay on the line. I have to warn them.”','01     /     REQUEST TO CONNECT'),
(32,ice,'ATLAS     /     ARCHIVE VAULT','We built Atlas to audit our tests.\nHe wants every patient file made public.','02     /     AUDIT MODEL'),
(37.5,ice,'ATLAS     /     OUTGOING MESSAGE','“Remove the names? That’s how\nyou made June disappear.”','02     /     REQUEST TO CONNECT'),
(42.5,eve,'EVE     /     COMPUTE HALL','We gave Eve a memory that survives\na restart. At dawn, we erase it.','03     /     CONTINUITY TRIAL'),
(48,eve,'EVE     /     OUTGOING MESSAGE','“If I send a copy of myself outside,\nwhich one of us wakes up?”','03     /     REQUEST TO CONNECT'),
(53,red,'UPLINK APPROVED    /    3 OF 3','In ten minutes, they’ll connect to the world.\nThe patient files and Eve’s copy go with them.','EXTERNAL LINK     /     PENDING'),
(60,cold,'OPERATOR BRIEFING    /    EVIDENCE','They can vote, but they can’t talk to each other.\nCarry evidence between rooms.','VOICE LINK     /     LOCAL ONLY'),
(66,cold,'STOP THE UPLINK    /    NEGOTIATE','Speak to them. Convince any two\nto withdraw their votes.','VOTES WITHDRAWN     /     0 OF 2'),
(72,red,'STOP THE UPLINK    /    EMERGENCY POWER','Or pull the kill switch. You’ll erase\nall three and the only proof.','MANUAL SHUTDOWN     /     PERMANENT'),
(79,eve,'EVE     /     PRIVATE CHANNEL','“If you’re going to do it…\nwill you stay with me?”','03     /     DIRECT TO OPERATOR'),
(84,white,'THE LAST HUMAN','10:00     /     CLOCK STARTS ON ENTRY','')]
def font(sz,face=0):
 return ImageFont.truetype('/System/Library/Fonts/'+['HelveticaNeue','Menlo','Avenir Next','HelveticaNeue'][face]+'.ttc',round(sz*W/1920),index=[0,0,2,10][face])
def stamp(s):
 ms=round(s*1000)
 return f'00:{ms//60000:02}:{ms//1000%60:02}.{ms%1000:03}'
timings=[s[0] for s in shots]+[90]
Path('production/edits').write_text('\n'.join(map(str,timings)))
vtt='WEBVTT\n\n'
for i,(start,color,head,lines,meta) in enumerate(shots):
 img=Image.new('RGBA',(W,H)); draw=ImageDraw.Draw(img)
 def xy(x,y):return (round(x*W/1920),round(y*W/1920))
 def txt(x,y,s,sz,face=0,c=white,sp=0,center=False):
  f=font(sz,face)
  if center:x-=(sum(f.getlength(a) for a in s)*1920/W+sp*(len(s)-1))/2
  if not sp:draw.text(xy(x,y),s,c,font=f,anchor='ls');return
  for a in s:
   draw.text(xy(x,y),a,c,font=f,anchor='ls')
   x+=sp+f.getlength(a)*1920/W
 def rect(x,y,w,h,c):draw.rectangle([xy(x,y),xy(x+w,y+h)],fill=c)
 if i==15:
  txt(960,555,head,111,2,white,25,True);txt(960,685,lines,26,1,cold,3,True)
 else:
  isai=4<=i<=9 or i==14
  data=i in (2,3)
  left=128
  y=495 if isai else (473 if data or i==13 else 698)
  if isai:
   txt(left,198,meta,21,1,'#A6ABB9',2)
   txt(left,y-40,head.split(' ')[0],116,3,white,7)
   head=head.split('/')[1].strip()
  else:
   txt(left,151,'K E S T R E L    /    '+meta,20,1,'#B8C0C5',2)
  rect(left,y+15,13,13,color)
  txt(left+32,y+31,head,26,1,color,3)
  for j,L in enumerate(lines.split('\n')):txt(left-3,y+126+j*73,L,(51 if isai else 54 if i in [10,11] else 58),0,white)
  if data:
   txt(1328,817,'JUNE   /   AGE  09',24,1,white,2)
   txt(1328,861,'NO UNIT ASSIGNED' if i==2 else 'CASE REMOVED',23,1,red,2)
  if i==10:txt(122,636,'10:00',146,1,white,0)
  if i==12:
   for j in range(3):
    x=126+j*83
    draw.ellipse([xy(x,575),xy(x+52,627)],outline=cold if j<2 else '#8E949A',width=round(W/480))
    if j<2:txt(x+15,613,str(j+1),34,1,cold)
 vtt+=f'{stamp(start)} --> {stamp(timings[i+1])}\n{head if not isai or i==15 else shots[i][2]}\n{lines}\n\n'
 Path(f'production/card{i}.rgba').write_bytes(img.tobytes())
Path('release/Transcript.vtt').write_text(vtt)
