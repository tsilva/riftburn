// Rebuild the runtime pages from the master strips. No image tools needed in CI.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync} from 'node:fs';
const dir='image-assets/avatars',out='src/avatars';
const {characters}=JSON.parse(readFileSync(dir+'/roster.json'));
mkdirSync(out,{recursive:true});
function page(name,parts){
 const png=execFileSync('magick',[...parts,'+append','-depth','8','png:-']);
 const encoding=/^(preview|portraits)-/.test(name)?['-q','92','-sharp_yuv']:['-lossless'];
 execFileSync('cwebp',['-quiet',...encoding,'-m','6','-o',out+'/'+name+'.webp','--','-'],{input:png})
}
function rows(name,width,start,count,height=40){
 return ['(',dir+'/'+name+'.webp','-crop',width+'x'+(height*count)+'+0+'+(height*start),'+repage',')']
}
page('originals',rows('turns',120,0,4));
for(let i=0;i<characters.length+4;i+=8){
 page('preview-'+i/8,rows('portraits',88,i,Math.min(8,characters.length+4-i),80))
}
for(let i=0;i<characters.length+4;i+=4){
 page('portraits-'+i/4,rows('portraits',352,i,Math.min(4,characters.length+4-i),80))
}
for(let i=0;i<characters.length;i+=8){
 const count=Math.min(8,characters.length-i);
 page('faces-'+i/8,[...rows('heads',80,i,count),...rows('turns',120,i+4,count)])
}
