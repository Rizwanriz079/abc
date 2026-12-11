export async function logo(file:File){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPEG or WebP image.');
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();
  for(const max of [440,320,240,160,100,65]){const scale=Math.min(1,max/Math.max(img.width,img.height)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.width*scale));cv.height=Math.max(1,Math.round(img.height*scale));const ctx=cv.getContext('2d');if(!ctx)throw Error('Cannot process this image.');ctx.drawImage(img,0,0,cv.width,cv.height);
   for(const kind of ['image/png','image/webp']){const v=cv.toDataURL(kind,.73);if(v.length<=30000)return v;}}
  throw Error('Choose a smaller image.');
 }finally{URL.revokeObjectURL(url);}
}
