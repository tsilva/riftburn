// Rebuild the runtime pages from the master strips. No image tools needed in CI.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync} from 'node:fs';
const dir='image-assets/avatars',out='src/avatars';
const {characters}=JSON.parse(readFileSync(dir+'/roster.json'));
mkdirSync(out,{recursive:true});
function page(name,parts){
 const png=execFileSync('magick',[...parts,'+append','-depth','8','png:-']);
 execFileSync('cwebp',['-quiet','-lossless','-m','6','-o',out+'/'+name+'.webp','--','-'],{input:png})
}
function rows(name,width,start,count){
 return ['(',dir+'/'+name+'.webp','-crop',width+'x'+(40*count)+'+0+'+(40*start),'+repage',')']
}
page('originals',rows('turns',120,0,4));
for(let i=0;i<characters.length;i+=8){
 const count=Math.min(8,characters.length-i);
 page('faces-'+i/8,[...rows('heads',80,i,count),...rows('turns',120,i+4,count)]);
 page('preview-'+i/8,rows('portraits',44,i,count));
 page('portraits-'+i/8,rows('portraits',176,i,count))
}
