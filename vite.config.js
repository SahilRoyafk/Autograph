import {defineConfig} from 'vite'

// Embed the static editor so the built file can also open directly from disk.
export default defineConfig({
  build:{assetsInlineLimit:100000},
  plugins:[{
    name:'standalone-editor',
    enforce:'post',
    generateBundle:{order:'post',handler(_,bundle){
      const html=bundle['index.html']
      html.source=String(html.source)
        .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g,(_,url)=>{
          const key=url.replace(/^\//,'')
          return '<script type="module">'+bundle[key].code.replace(/<\/script/gi,'<\\/script')+'</script>'
        })
        .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g,(_,url)=>'<style>'+bundle[url.replace(/^\//,'')].source+'</style>')
    }}
  }]
})
