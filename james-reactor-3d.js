/* JÂMES procedural 3D ARC reactor. Original geometry; SVG remains fallback. */
(async()=>{
 const host=document.querySelector('.arc-hologram');if(!host||!window.WebGLRenderingContext)return;
 try{
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.1,100);camera.position.z=8.4;
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
 renderer.domElement.className='reactor-3d-canvas';renderer.domElement.setAttribute('aria-label','Reator ARC holográfico tridimensional azul e branco');host.prepend(renderer.domElement);
 const root=new T.Group();scene.add(root);
 const mat=(color,metalness,roughness,emissive=0,ei=0)=>new T.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity:ei});
 const steel=mat(0x789eae,.82,.28,0x164d63,.45),silver=mat(0xc9f8ff,.72,.18,0x4acfff,.65),dark=mat(0x071d2a,.78,.3,0x06334a,.8),coilMat=mat(0x64dfff,.62,.2,0x27cfff,2.1),coilHi=mat(0xd9ffff,.55,.16,0x8ceeff,2.8),blue=mat(0x63dfff,.2,.16,0x20cfff,3.8),white=mat(0xeaffff,.25,.12,0x65ddff,5);
 [steel,silver,dark,coilMat,coilHi,blue,white].forEach(m=>{m.transparent=true;m.opacity=.76;m.depthWrite=false;});
 const add=(g,m,p=root)=>{const o=new T.Mesh(g,m);p.add(o);return o};
 const disk=(r,d,m,z)=>{const o=add(new T.CylinderGeometry(r,r,d,96),m);o.rotation.x=Math.PI/2;o.position.z=z;return o};
 const ring=(r,t,m,z)=>{const o=add(new T.TorusGeometry(r,t,12,128),m);o.position.z=z;return o};
 disk(2.02,.34,dark,-.12);disk(1.94,.18,steel,.08);ring(1.99,.075,silver,.18);ring(1.84,.045,dark,.24);ring(1.72,.075,steel,.27);ring(1.57,.035,silver,.31);ring(1.43,.055,dark,.34);ring(1.3,.035,silver,.38);
 for(let i=0;i<32;i++){const a=i*Math.PI*2/32,g=new T.Group();g.position.set(Math.cos(a)*1.84,Math.sin(a)*1.84,.22);g.rotation.z=a;add(new T.BoxGeometry(.105,.29,.035),dark,g);const s=add(new T.CylinderGeometry(.035,.035,.025,16),silver,g);s.rotation.x=Math.PI/2;s.position.y=.19;}
 const coils=new T.Group();root.add(coils);
 for(let i=0;i<12;i++){const a=i*Math.PI*2/12,p=new T.Group();p.position.set(Math.cos(a)*1.08,Math.sin(a)*1.08,.48);p.rotation.z=a+Math.PI/2;coils.add(p);
 const b=add(new T.BoxGeometry(.38,.53,.22),dark,p);b.position.z=-.045;const f=add(new T.BoxGeometry(.32,.46,.06),coilMat,p);f.position.z=.09;
 for(let j=0;j<7;j++){const w=add(new T.TorusGeometry(.145,.022,8,32),j%2?coilHi:coilMat,p);w.position.set(0,-.17+j*.055,.145);}
 const cap=add(new T.BoxGeometry(.39,.045,.075),silver,p);cap.position.set(0,.27,.12);}
 ring(1.02,.075,silver,.55);ring(.91,.045,coilMat,.58);disk(.82,.12,dark,.51);ring(.78,.035,steel,.61);
 for(let i=0;i<48;i++){const a=i*Math.PI*2/48,p=add(new T.SphereGeometry(.027,8,8),silver);p.position.set(Math.cos(a)*.69,Math.sin(a)*.69,.63);}
 ring(.6,.055,silver,.66);ring(.49,.035,blue,.69);disk(.43,.08,blue,.65);disk(.32,.055,white,.72);
 const aura=add(new T.SphereGeometry(.34,32,24),new T.MeshBasicMaterial({color:0x42dfff,transparent:true,opacity:.2}));aura.position.z=.78;aura.scale.set(1,1,.35);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,b=add(new T.BoxGeometry(.12,.62,.11),steel);b.position.set(Math.cos(a)*1.19,Math.sin(a)*1.19,.57);b.rotation.z=a;const v=add(new T.SphereGeometry(.045,12,10),silver);v.position.set(Math.cos(a)*1.48,Math.sin(a)*1.48,.62);}
 scene.add(new T.HemisphereLight(0xd8fbff,0x071b2b,2.8));const key=new T.DirectionalLight(0xcaf8ff,2.5);key.position.set(-3,4,7);scene.add(key);
 const rim=new T.PointLight(0x27cfff,22,8);rim.position.set(0,0,2.5);scene.add(rim);const warm=new T.PointLight(0x55dfff,3,5);warm.position.set(2,-1,2);scene.add(warm);
 const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)};new ResizeObserver(resize).observe(host);resize();
 let down=false,lx=0,ly=0,rx=0,ry=0;const el=renderer.domElement;
 el.addEventListener('pointerdown',e=>{down=true;lx=e.clientX;ly=e.clientY;el.setPointerCapture(e.pointerId)});
 el.addEventListener('pointermove',e=>{if(!down)return;ry+=(e.clientX-lx)*.008;rx+=(e.clientY-ly)*.008;lx=e.clientX;ly=e.clientY});
 el.addEventListener('pointerup',()=>down=false);el.addEventListener('pointercancel',()=>down=false);
 host.classList.add('three-ready');let tick=0;
 const animate=()=>{if(!document.hidden){if(!down&&!reduced){root.rotation.z+=.0009;coils.rotation.z-=.0015}root.rotation.x+=(rx-root.rotation.x)*.035;root.rotation.y+=(ry-root.rotation.y)*.035;tick+=.025;white.emissiveIntensity=reduced?4:3.3+Math.sin(tick)*.65;renderer.render(scene,camera)}requestAnimationFrame(animate)};animate();
 }catch(e){console.warn('3D indisponível; mantendo projeção SVG.',e)}
})();