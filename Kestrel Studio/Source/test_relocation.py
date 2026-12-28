"""Open an extracted copy, compare with the approved assembly, and inspect 4K details in the copy."""
from pathlib import Path
import os,sys,json,tempfile,subprocess,zipfile
base=Path(__file__).resolve().parents[1]
proof=base/'01 Audit'/'Transport.json'
def reopen():
    import bpy
    sys.path.insert(0,str(base/'Source'))
    import confirm_release as checks, optics
    item=Path(bpy.data.filepath).resolve()
    assert item.parent!=base and item.parent.name.startswith('Kestrel recheck ')
    report={'filename':item.name,'reopened_separately':True,'blender':bpy.app.version_string}
    checks.HOME=item.parent
    checks.validate(report)
    approved=json.loads((base/'01 Audit'/'Release.json').read_text())
    for k in ('scenes','archive_files','file_digests','action_sha256','finish_digest','native_takes','camera_checks','missing','keyframes'):
        assert report[k]==approved[k],k
    short={k:report[k] for k in ('filename','reopened_separately','blender','objects','materials','meshes','actions','keyframes','archive_media_bytes','missing','native_takes','checked_finish_geometry','camera_checks')}
    short.update(status='pass',verified_files=len(report['file_digests']),archive_sha256=(base/'Kestrel 07.zip.sha256').read_text().split()[0],blend_sha256=report['file_digests'][item.name])
    proof.write_text(json.dumps(short,indent=2)+'\n')
    print('RELOCATED AND VERIFIED',short['verified_files'],'hashes',flush=True)
    os.environ.update(K_CLEAN='1',K_CPU='1',K_KERNEL='OFF',K_SCENE='KESTREL   /   Incident 041',K_MIN='6',K_NOISE='.026',K_SERVICE='W13 E13 W02 E04',K_BOUNCES='7')
    for code,rect,mode in [('B18','20,1490,860,645','1'),('B10','1024,145,750,1140','0')]:
        os.environ.update(K_REGION=rect,K_STAGE_OVERRIDE=mode)
        sys.argv=['blender','--','Work/Relocated','3840','26',code]
        optics.run()
def unpack():
    with tempfile.TemporaryDirectory(dir=base/'Work',prefix='Kestrel recheck ') as tmp:
        with zipfile.ZipFile(base/'Kestrel 07.zip') as archive:
            for name in archive.namelist():
                assert not Path(name).is_absolute() and '..' not in Path(name).parts
            archive.extractall(tmp)
        print('EXTRACTED',len(archive.namelist()),flush=True)
        cmd=['blender','-b',str(Path(tmp)/'Kestrel 07.blend'),'-t','6','--disable-autoexec','--python-exit-code','1','-P',str(Path(__file__).resolve())]
        subprocess.run(cmd,cwd=tmp,check=True)
if __name__=='__main__':
    if 'bpy' in sys.modules:reopen()
    else:unpack()

