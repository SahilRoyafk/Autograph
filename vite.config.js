import {defineConfig} from 'vite'

// Embed the static editor so the built file can also open directly from disk.
let assetBase = '/'
export default defineConfig({
  build:{assetsInlineLimit:100000},
  plugins:[{
    name:'standalone-editor',
    enforce:'post',
    configResolved(config){assetBase=config.base},
    generateBundle:{order:'post',handler(_,bundle){
      const html=bundle['index.html']
      html.source=String(html.source)
        .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g,(_,url)=>{
          const key=url.slice(assetBase.length)
          return '<script type="module">'+bundle[key].code.replace(/<\/script/gi,'<\\/script')+'</script>'
        })
        .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g,(_,url)=>'<style>'+bundle[url.slice(assetBase.length)].source+'</style>')
    }}
  }]
})
