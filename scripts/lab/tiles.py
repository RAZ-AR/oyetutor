"""Живые плитки для экрана «Все питомцы»: python3 scripts/lab/tiles.py [id …] → public/pet/tiles/<id>.webp
Нужны Chrome, Pillow и запущенный python3 -m http.server 3018 в корне. У каждого питомца своё место и своё дело.
Кадр высокий, как плитка три на три. Конец плавно перетекает в начало, поэтому стыка не видно."""
import json, os, subprocess, sys, tempfile
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public/pet/tiles'); W, H, FPS, SEC, MIX = 330, 460, 16, 3.25, 4
# id: [стенд, герой, фон, что делает, сколько секунд до записи]
PETS = {
    'snezhok': ['friends', 'snezhok', 'snow', "pet.show('wave')", 1.1],
    'mila': ['friends', 'mila', 'meadow', "pet.setMood('joy')", .5],
    'ugolek': ['friends', 'ugolek', 'sunset', "pet.show('phones')", 1.6],
    'zefir': ['paws', 'zefir', 'sky', "pet.setClose(true);STEP(5);pet.setMood('wave')", .15],
    'tinto': ['paws', 'tinto', 'night', "pet.setClose(true);STEP(5);pet.setMood('wave')", .15],
    'lila': ['paws', 'lila', 'party', "pet.setClose(true);STEP(5);pet.setMood('wave')", .15],
    'gromych': ['index', 'D', 'studio', "pet.setMood('laugh')", .6],
    'zhuzha': ['index', 'E', 'party', "pet.setMood('joy')", 1],
    'pik': ['index', 'F', 'night', "pet.setMood('joy')", .6],
}
READY = """(async()=>{const W=(ms)=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<150&&!window.pet;i++)await W(100);await W(1200);const s=document.querySelector('.stage');for(const e of document.querySelectorAll('.panel,.play,.stick,#status,#words,#say'))e.style.display='none';document.body.style.display='block';s.style.height='100vh';
await pet.setHero('%s');for(const k of ['setScene'])pet[k]('%s');await pet.wear({head:null,neck:null,face:null,stickers:[]});pet.setCoat('original');await W(600);pet.settle();let q=0,stop=false;if(pet.stop)pet.stop();else{window.requestAnimationFrame=()=>0;await W(100)}
window.STEP=(t)=>{if(pet.advance)for(let i=0;i<t*60;i++)pet.advance(1/60);else pet.sim(t);pet.draw()};pet.setMood('calm');STEP(1.5);%s;STEP(%s);return 'готов'})()"""
for id_ in sys.argv[1:] or PETS:
    page, hero, scene, act, lead = PETS[id_]; n = round(FPS * SEC); tmp = tempfile.mkdtemp(); steps = [[READY % (hero, scene, act, lead), 100, None]] + [[f'STEP({1 / FPS});null', 8, f'{tmp}/{i:03d}.jpg'] for i in range(n + MIX)]
    json.dump(steps, open(tmp + '/s.json', 'w')); print(id_, subprocess.run(['node', HERE + '/shot.mjs', tmp + '/s.json', f'{W},{H},1', f'http://127.0.0.1:3018/scripts/lab/{page}.html?hero={hero}'], capture_output=True, text=True).stdout.strip())
    f = [Image.open(f'{tmp}/{i:03d}.jpg').convert('RGB') for i in range(n + MIX)]; loop = [Image.blend(f[n + i], f[i], (i + 1) / (MIX + 1)) if i < MIX else f[i] for i in range(n)]
    path = f'{OUT}/{id_}.webp'; loop[0].save(path, save_all=True, append_images=loop[1:], duration=round(1000 / FPS), loop=0, quality=60, method=5); print('  ', os.path.getsize(path) >> 10, 'КБ')
