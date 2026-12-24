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
const graves=characters.indexOf('Graves');
for(let i=0;i<characters.length+4;i+=4){
 const count=Math.min(4,characters.length+4-i);
 const parts=rows('portraits',352,i,count,80);
 // Graves's hurt pose starts 8 px past its grid line in the master.
 // Align the helmet crest with idle and exclude the adjacent helmet.
 const row=graves+4-i;
 if(graves!==-1&&row>=0&&row<count){
  parts.push('(',dir+'/portraits.webp','-crop','88x80+184+'+(i+row)*80,'+repage',')',
   '-geometry','+176+'+row*80,'-composite')
 }
 page('portraits-'+i/4,parts)
}
for(let i=0;i<characters.length;i+=8){
 const count=Math.min(8,characters.length-i);
 page('faces-'+i/8,[...rows('heads',80,i,count),...rows('turns',120,i+4,count)])
}
