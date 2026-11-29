(function(root){
  const encoder=new TextEncoder();
  const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
  function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
  const put16=(v,o,n)=>new DataView(v.buffer,v.byteOffset,v.byteLength).setUint16(o,n,true);
  const put32=(v,o,n)=>new DataView(v.buffer,v.byteOffset,v.byteLength).setUint32(o,n>>>0,true);
  async function zipStore(files){
    if(files.length>65535)throw Error('Trop de fichiers pour ZIP classique');
    const locals=[],centrals=[];let offset=0;
    for(const file of files){const name=String(file.path||file.name||'fichier').replace(/\\/g,'/').replace(/^\/+/,''),nameBytes=encoder.encode(name),data=new Uint8Array(await file.blob.arrayBuffer()),crc=crc32(data);
      const local=new Uint8Array(30+nameBytes.length);put32(local,0,0x04034b50);put16(local,4,20);put16(local,6,0x0800);put16(local,8,0);put16(local,10,0);put16(local,12,0);put32(local,14,crc);put32(local,18,data.length);put32(local,22,data.length);put16(local,26,nameBytes.length);put16(local,28,0);local.set(nameBytes,30);locals.push(local,data);
      const central=new Uint8Array(46+nameBytes.length);put32(central,0,0x02014b50);put16(central,4,20);put16(central,6,20);put16(central,8,0x0800);put16(central,10,0);put16(central,12,0);put16(central,14,0);put32(central,16,crc);put32(central,20,data.length);put32(central,24,data.length);put16(central,28,nameBytes.length);put16(central,30,0);put16(central,32,0);put16(central,34,0);put16(central,36,0);put32(central,38,0);put32(central,42,offset);central.set(nameBytes,46);centrals.push(central);offset+=local.length+data.length;
    }
    const centralSize=centrals.reduce((n,b)=>n+b.length,0),end=new Uint8Array(22);put32(end,0,0x06054b50);put16(end,4,0);put16(end,6,0);put16(end,8,files.length);put16(end,10,files.length);put32(end,12,centralSize);put32(end,16,offset);put16(end,20,0);
    return new Blob([...locals,...centrals,end],{type:'application/zip'});
  }
  async function defaultInflateRaw(bytes,limit=100*1024*1024){if(typeof DecompressionStream==='undefined')throw Error('Décompression DEFLATE indisponible dans ce navigateur');const ds=new DecompressionStream('deflate-raw');const writer=ds.writable.getWriter();writer.write(bytes);writer.close();const reader=ds.readable.getReader(),parts=[];let length=0;for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>limit){await reader.cancel();throw Error('Archive refusée : taille décompressée excessive')}parts.push(value)}const out=new Uint8Array(length);let off=0;for(const part of parts){out.set(part,off);off+=part.length}return out;}
  async function readZip(input,options={}){
    const bytes=input instanceof Uint8Array?input:new Uint8Array(input instanceof ArrayBuffer?input:await input.arrayBuffer());
    const maxFiles=options.maxFiles||500,maxTotal=options.maxTotalSize||200*1024*1024,maxFile=options.maxFileSize||100*1024*1024,maxRatio=options.maxRatio||200;
    const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let eocd=-1;
    for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(dv.getUint32(p,true)===0x06054b50){eocd=p;break;}
    if(eocd<0)throw Error('Archive ZIP invalide (fin introuvable)');
    const count=dv.getUint16(eocd+10,true),centralSize=dv.getUint32(eocd+12,true),centralOffset=dv.getUint32(eocd+16,true);
    if(count===0xffff||centralOffset===0xffffffff||centralSize===0xffffffff)throw Error('ZIP64 non pris en charge');
    if(count>maxFiles||centralOffset+centralSize>eocd||centralOffset+centralSize>bytes.length)throw Error('Archive refusée : limites ou index ZIP invalide');
    const decoder=new TextDecoder(),items=[];let p=centralOffset,total=0;
    for(let n=0;n<count;n++){
      if(p+46>bytes.length||dv.getUint32(p,true)!==0x02014b50)throw Error('Index ZIP invalide');
      const flags=dv.getUint16(p+8,true),method=dv.getUint16(p+10,true),crc=dv.getUint32(p+16,true),compressed=dv.getUint32(p+20,true),size=dv.getUint32(p+24,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),local=dv.getUint32(p+42,true);
      if(flags&1)throw Error('ZIP chiffré non pris en charge');if(method!==0&&method!==8)throw Error('Méthode ZIP non prise en charge : '+method);
      if(size>maxFile||total+size>maxTotal||(size>0&&(compressed===0||size/Math.max(1,compressed)>maxRatio)))throw Error('Archive refusée : taille ou ratio de compression excessif');
      const rawName=bytes.subarray(p+46,p+46+nl),name=decoder.decode(rawName).replace(/\\/g,'/');
      if(!name||name.startsWith('/')||/^[a-zA-Z]:/.test(name)||name.split('/').some(part=>part==='..'))throw Error('Chemin ZIP dangereux refusé');
      p+=46+nl+xl+cl;if(name.endsWith('/'))continue;
      if(local+30>bytes.length||dv.getUint32(local,true)!==0x04034b50)throw Error('Entrée locale ZIP invalide');
      const lnl=dv.getUint16(local+26,true),lxl=dv.getUint16(local+28,true),start=local+30+lnl+lxl,end=start+compressed;
      if(end>bytes.length||start<0)throw Error('Données ZIP tronquées');
      const payload=bytes.subarray(start,end);let out;
      if(method===0)out=payload.slice();else out=await (options.inflateRaw||defaultInflateRaw)(payload,Math.min(size,maxFile,maxTotal-total));
      if(out.length!==size||crc32(out)!==crc)throw Error('Intégrité ZIP invalide : '+name);
      total+=size;items.push({name,bytes:out,size});
    }
    return items;
  }
  root.PliZip={zipStore,crc32,readZip};if(typeof module!=='undefined'&&module.exports)module.exports=root.PliZip;
})(typeof window!=='undefined'?window:globalThis);
