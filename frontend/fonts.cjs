const fs=require('node:fs')
const dir='public/fonts'
fs.mkdirSync(dir,{recursive:true})
for(const [pkg,name] of [['@fontsource-variable/archivo','archivo-latin-wght-normal.woff2'],['@fontsource/courier-prime','courier-prime-latin-700-normal.woff2']]){
 const base='node_modules/'+pkg
 fs.copyFileSync(base+'/files/'+name,dir+'/'+name)
 if(fs.existsSync(base+'/LICENSE'))fs.copyFileSync(base+'/LICENSE',dir+'/'+name+'.txt')
}
