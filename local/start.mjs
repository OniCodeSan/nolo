// The CLI publishes on all interfaces. Restrict its Docker create requests
// to loopback using a temporary, private Unix socket for this child only.
import http from 'node:http'
import net from 'node:net'
import {execFileSync, spawn} from 'node:child_process'
import {mkdtempSync, rmdirSync, readFileSync} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
process.umask(0o077)
assert.match(readFileSync('supabase/config.toml','utf8'),/^project_id = "moviq-dev"/)
const endpoint = process.env.DOCKER_HOST || execFileSync('docker',
  ['context','inspect','--format','{{.Endpoints.docker.Host}}'],{encoding:'utf8'}).trim()
assert(endpoint.startsWith('unix:///'))
const socketPath = endpoint.slice(7)
const dir = mkdtempSync('/tmp/moviq-')
const socket = dir+'/docker.sock'
const proxy = http.createServer(async (req,res)=>{
  const headers = {...req.headers}
  let body
  if(req.method==='POST' && req.url.split('?')[0].endsWith('/containers/create')){
    const chunks=[]
    for await(const chunk of req) chunks.push(chunk)
    const spec=JSON.parse(Buffer.concat(chunks))
    if(spec.Labels?.['com.supabase.cli.project']!=='moviq-dev'){
      res.writeHead(403).end()
      return
    }
    for(const bindings of Object.values(spec.HostConfig.PortBindings || {})){
      for(const binding of bindings) binding.HostIp='127.0.0.1'
    }
    body=JSON.stringify(spec)
    delete headers['transfer-encoding']
    headers['content-length']=Buffer.byteLength(body)
  }
  const upstream=http.request({socketPath,path:req.url,method:req.method,headers},reply=>{
    res.writeHead(reply.statusCode,reply.headers)
    reply.pipe(res)
  })
  upstream.on('error',()=>res.destroy())
  if(body) upstream.end(body)
  else req.pipe(upstream)
})
proxy.on('upgrade',(req,client,head)=>{
  const upstream=net.connect(socketPath)
  upstream.on('error',()=>client.destroy())
  client.on('error',()=>upstream.destroy())
  upstream.write([req.method+' '+req.url+' HTTP/1.1',...Object.entries(req.headers).map(([k,v])=>k+': '+v),'',''].join('\r\n'))
  upstream.write(head)
  client.pipe(upstream).pipe(client)
})
proxy.listen(socket)
await once(proxy,'listening')
try {
  const cli=spawn('supabase',['start','-x','imgproxy,vector,edge-runtime,realtime'],{
    env:{...process.env,DOCKER_HOST:'unix://'+socket,DOCKER_CONTEXT:''},
    stdio:['ignore','ignore','inherit']
  })
  const [code]=await once(cli,'exit')
  assert.equal(code,0)
} finally {
  proxy.close()
  proxy.closeAllConnections()
  rmdirSync(dir)
}
