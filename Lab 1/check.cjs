// Windows: run against a dedicated, freshly extracted nginx directory.
const fs = require('node:fs');
const path = require('node:path');
const {spawn,execFileSync} = require('node:child_process');
const {randomBytes} = require('node:crypto');
const assert = require('node:assert/strict');
const [nginxDir, serviceDir, openssl='openssl'] = process.argv.slice(2);
if (!nginxDir || !serviceDir || !process.env.DB_PASSWORD) throw Error('Supply nginxDir, serviceDir and DB_PASSWORD');
const root = path.resolve(nginxDir), service = path.resolve(serviceDir);
const nginx = path.join(root,'nginx.exe');
const run = (exe,args,opts={}) => execFileSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8',...opts});
const copy = (src,dest) => copyTree(src,path.join(root,dest));
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const workers = [];
let proxy;
const password = randomBytes(24).toString('hex');
function curl(host,route,extra=[],http=false) {
    return run('curl.exe',['--noproxy','*','--max-time','5','-sS','--cacert','conf/notes.crt','--resolve',host+':'+(http?80:443)+':127.0.0.1',...extra,(http?'http://':'https://')+host+route]);
}
async function main() {
    copy(path.join(__dirname,'nginx.windows.conf'),'conf/lab.conf');
    copy(path.join(__dirname,'www'),'www');
    copy(path.join(service,'public'),'site');
    run(openssl,['req','-x509','-nodes','-days','30','-newkey','rsa:2048','-keyout','conf/notes.key','-out','conf/notes.crt','-subj','/CN=notes.local','-addext','subjectAltName=DNS:notes.local,DNS:second.local'],{stdio:'ignore'});
    const hash=run(openssl,['passwd','-apr1','-stdin'],{input:password+'\n'}).trim();
    fs.writeFileSync(path.join(root,'conf/htpasswd'),'admin:'+hash+'\n');
    run(nginx,['-t','-c','conf/lab.conf']);
    for (const id of [1,2]) {
        const port=3100+id;
        const child=spawn(process.execPath,['server.js'],{cwd:service,windowsHide:true,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),INSTANCE_ID:'backend-'+id},stdio:'inherit'});
        workers.push(child);
        for(let i=0;i<50;i++){
            const health=await fetch('http://127.0.0.1:'+port+'/health').then(r=>r.json()).catch(()=>null);
            if(health?.status==='ok' && health.instance==='backend-'+id) break;
            await sleep(100);
            if(i===49) throw Error('Backend not ready: '+port);
        }
    }
    proxy=spawn(nginx,['-c','conf/lab.conf'],{cwd:root,windowsHide:true,stdio:'inherit'});
    await sleep(600);
    const redirect=curl('notes.local','/',['-I'],true);
    assert.match(redirect,/301 /);assert.match(redirect,/Location: https:\/\/notes.local\//i);
    console.log(redirect.trim());
    assert.match(curl('notes.local','/'),/Облачные заметки/);
    const api=()=>JSON.parse(curl('notes.local','/api/notes',['--fail'])).instance;
    const ids=[api(),api()];assert.equal(new Set(ids).size,2);console.log('GET /api/notes:',ids.join(', '));
    for(const [route,pattern] of [['/docs/',/каталог документации/i],['/missing',/Такой страницы нет/]])assert.match(curl('notes.local',route),pattern);
    const code=(host,route,extra=[])=>curl(host,route,['-o','NUL','-w','%{http_code}',...extra]);
    assert.equal(code('notes.local','/missing'),'404');
    assert.equal(code('notes.local','/admin'),'401');
    assert.equal(code('notes.local','/admin',['-u','admin:'+password]),'200');
    assert.match(curl('second.local','/'),/Второй виртуальный хост/);
    assert.equal(code('notes.local','/',['-H','Host: unknown.invalid']),'404');
    console.log('Static page and /docs OK; custom 404 OK; /admin 401, authenticated 200; second.local isolated; unknown Host 404');
    const codes=Array.from({length:25},()=>code('notes.local','/api/notes'));
    assert.ok(codes.includes('429'));console.log('Rate limit:',codes.join(' '));
    await sleep(1200);
    const exited=new Promise(resolve=>workers[0].once('exit',resolve));workers[0].kill();await exited;
    const down=await fetch('http://127.0.0.1:3101/health').then(()=>false,()=>true);assert.ok(down);
    for(let i=0;i<3;i++){assert.equal(api(),'backend-2');console.log('3101 offline; HTTPS /api/notes: 200 backend-2');}
    assert.match(curl('notes.local','/',['--fail']),/Облачные заметки/);
    console.log('HTTPS /: 200 after backend-1 stopped');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>{
    if(proxy && proxy.exitCode===null) run(nginx,['-s','quit','-c','conf/lab.conf']);
    workers.forEach(child=>{if(child.exitCode===null)child.kill();});
});

function copyTree(src,dest) {
    if (!fs.statSync(src).isDirectory()) return fs.copyFileSync(src,dest);
    fs.mkdirSync(dest,{recursive:true});
    for(const entry of fs.readdirSync(src)) copyTree(path.join(src,entry),path.join(dest,entry));
}
