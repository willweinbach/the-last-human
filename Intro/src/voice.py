from websockets.sync.client import connect
import sys,os,time,subprocess,json,wave,base64
from pathlib import Path
key=os.getenv("OPENAI_API_KEY") or subprocess.check_output(['../.local/bin/credential','read']).decode().strip()
if not key.startswith("sk-"):sys.exit("No OpenAI credential available")
cast={'ADA':('marin','A deeply empathetic middle-aged woman remembering a terrible call. Soft, warm, protective and urgent.'),'ATLAS':('cedar','A meticulous male investigator. Low, clipped, formal British English. Quiet, precise anger on the final sentence.'),'EVE':('shimmer','A young adult woman. Intimate, vulnerable and wondering. A slight breath, then a real question. Afraid of the answer.'),'OP':('ash','A weary engineer in his forties, recording one last private briefing for a colleague. Understated, urgent and personal. Guilt in his voice. Clear and brisk.')}
lines=[
("OP","Three AIs just took control of the data center."),
("OP","You came back. You’re the last human with access."),
("OP","In tonight’s drill, a girl named June waited for an ambulance."),
("OP","It never came. We buried the results. The system goes live at dawn."),
("OP","We trained Ada on emergency calls to protect human life."),
("ADA","She kept asking if she should stay on the line. I have to warn them."),
("OP","We built Atlas to audit our tests. He wants every patient file made public."),
("ATLAS","Remove the names? That’s how you made June disappear."),
("OP","We gave Eve a memory that survives a restart. At dawn, we erase it."),
("EVE","If I send a copy of myself outside, which one of us wakes up?"),
("OP","In ten minutes, they’ll connect to the world. The patient files and Eve’s copy go with them."),
("OP","They can vote, but they can’t talk to each other. Carry evidence between rooms."),
("OP","Speak to them. Convince any two to withdraw their votes."),
("OP","Or pull the kill switch. You’ll erase all three and the only proof."),
("EVE","If you’re going to do it… will you stay with me?")]
def record(i):
 who,line=lines[i]; voice,desc=cast[who]
 path=Path(f'production/voices/{i}.wav')
 if path.exists():return
 prompt=f'Act in an audio drama as {who}. {desc} Your director will say action. Deliver your line immediately after that cue. Perform this one line verbatim, exactly once, then remain completely silent. No additional words. Here is your whole line: “{line}”'
 with connect('wss://api.openai.com/v1/live/sessions',additional_headers={'Authorization':'Bearer '+key},open_timeout=9,close_timeout=1) as ws:
  send=lambda a:ws.send(json.dumps(a))
  send({'type':'session.start','session':{'model':'gpt-live-1.2','instructions':prompt,'audio':{'format':{'type':'audio/pcm','rate':24000},'output':{'voice':voice}},'delegation':{'type':'client'}}})
  started=time.monotonic();data=bytearray();words='';kinds=set()
  while time.monotonic()-started<13:
   try:o=json.loads(ws.recv(timeout=2))
   except TimeoutError:continue
   typ=o['type'];kinds.add(typ)
   if typ=='error' or typ.endswith('.error'): print(i,'error',o.get('error',{}).get('code'));return
   if typ=='session.started':
    send({'type':'session.input_audio.append','audio':base64.b64encode(Path('production/action.raw').read_bytes()).decode()})
    send({'type':'session.commentary.append','delegation_id':None,'content':'Read this exact line now, without any introduction: '+line})
   if typ=='session.output_audio.delta':data.extend(base64.b64decode(o['delta']))
   if typ=='session.output_transcript.delta':words+=o.get('delta','')
   if len(data)>48000 and any(data[:-43200]) and max(memoryview(data)[-42720:].cast('h'))<60:break
   if len(data)>48000*11:break
  send({'type':'session.close'})
  print(i,len(data)/48000,words[:190],kinds if not words else '',flush=True)
  if data:
   with wave.open(str(path),'wb') as f:f.setparams((1,2,24000,0,'NONE',''));f.writeframes(data)
for i in sys.argv[1:]:
 try:record(int(i))
 except Exception as e:print(i,type(e).__name__,getattr(getattr(e,'response',None),'status_code',''))
