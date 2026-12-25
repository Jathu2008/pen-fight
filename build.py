"""Build offline edition and portable source. Requires esbuild in PATH."""
from pathlib import Path
from subprocess import check_output
from zipfile import ZipFile, ZIP_DEFLATED
import base64,json,re,os
os.chdir(Path(__file__).resolve().parent)
release=Path('release')
release.mkdir(exist_ok=True)
def bundle(file):
    return check_output(['esbuild',file,'--bundle','--target=es2022','--minify'],text=True)
html=Path('index.html').read_text()
html=re.sub(r'<link rel="preload".*?>','',html)
html=re.sub(r'<link rel="stylesheet" href="(.*?)">',lambda m:'<style>'+Path(m[1].split('?',1)[0]).read_text()+'</style>',html)
for name in ('montserrat.woff2','mona-sans.woff2','fraunces-display.woff2'):
    html=html.replace('../assets/'+name,'data:font/woff2;base64,'+base64.b64encode(Path('assets',name).read_bytes()).decode())
html=html.replace('<script defer src="./src/vendor/gsap.min.js"></script>','<script>'+Path('src/vendor/gsap.min.js').read_text().replace('</script','<\\/script')+'</script>')
for name,mime in [('pentemon.svg','image/svg+xml'),('pentemon-32.png','image/png'),('pentemon-180.png','image/png')]:
    asset=Path('assets')/name
    html=html.replace('./'+asset.as_posix(),'data:'+mime+';base64,'+base64.b64encode(asset.read_bytes()).decode())
html=html.replace('<script type="module" async src="./src/ui/boot-particles.js"></script>','<script>'+bundle('src/ui/boot-particles.js').replace('</script','<\\/script')+'</script>')
worker=json.dumps(bundle('src/ai/worker.js'))
main=bundle('src/main.js')
script=f'globalThis.PFWorker=URL.createObjectURL(new Blob([{worker}],{{type:"text/javascript"}}));\n{main}'
html=html.replace('<script type="module" src="./src/main.js"></script>','<script>'+script.replace('</script','<\\/script')+'</script>')
(release/'Pentemon-Afterglow.html').write_text(html)
with ZipFile(release/'Pentemon-Afterglow.zip','w',ZIP_DEFLATED) as z:
    for f in ('README.md','index.html','build.py'):
        z.write(f)
    for d in ('assets','src','styles','tests'):
        for f in sorted(Path(d).rglob('*')):
            if f.is_file() and '__pycache__' not in f.parts:
                z.write(f)
