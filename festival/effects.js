import * as T from 'three';

// Basic crowd materials include a baked local shading term. Add slow moving
// beams in world space, shared by the close-up figures and the distant cards.
export function houseLights(crowd) {
  const pulse={value:0},fade={value:0};
  const tuned=new Set();
  return (time,state)=>{
    if(!crowd?.visible)return;
    pulse.value=time;fade.value=state.night;
    crowd.traverse(o=>{
      const m=o.material;
      if(!m?.vertexColors||tuned.has(m))return;
      tuned.add(m);
      m.onBeforeCompile=shader=>{
        shader.uniforms.pulse=pulse;
        shader.uniforms.fade=fade;
        shader.vertexShader='varying vec3 sitePos;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n sitePos=(modelMatrix*vec4(transformed,1.)).xyz;');
        shader.fragmentShader='varying vec3 sitePos;uniform float pulse,fade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 pos=sitePos.xz;
          float darkness=smoothstep(.22,.85,fade);
          float ground=smoothstep(.0,1.65,sitePos.y);
          float luminance=dot(diffuseColor.rgb,vec3(.21,.72,.07));
          vec3 ambient=mix(diffuseColor.rgb,vec3(.65,.75,1.2)*luminance,.39);
          float wave=sin(pos.x*.092+pos.y*.056+pulse*1.72);
          float ray=pow(max(.0,wave),9.);
          float rim=pow(max(.0,-wave),17.);
          vec3 reflected=(vec3(.02,.42,.9)*ray+vec3(1.,.04,.26)*rim)*ground;
          diffuseColor.rgb=mix(diffuseColor.rgb,ambient*(.105+.32*ground)+reflected*(.11+luminance*.65),darkness);
        `);
      };
      m.customProgramCacheKey=()=> 'Figurație 2026';
      m.needsUpdate=true;
    });
  };
}

// A source on each stage and a warm bounce on the avenue. Keep the rig
// independent of the geometry exported to GLB.
export function spill(scene,entries) {
  const washes=[
    ['main',1,0x5577ff,0,10,-10,62,1100],
    ['arena',0,0x9e49ff,0,12,10,49,920],
    ['street',0,0xff8844,0,4,4,16,75]
  ].map(([sector,index,color,x,y,z,reach,level])=>{
    const item=entries.filter(e=>e.id===sector)[index];
    if(!item)return;
    const source=new T.PointLight(color,0,reach,1.7);
    scene.add(source);
    return {item,source,offset:new T.Vector3(x,y,z),level};
  }).filter(Boolean);
  return (time,state)=>washes.forEach(({item,source,offset,level},i)=>{
    let shown=true;
    for(let o=item.node;o;o=o.parent)if(!o.visible)shown=false;
    source.position.copy(offset);item.node.localToWorld(source.position);
    source.intensity=state.quality==='high'&&shown?
      level*state.night*state.night*(.8+.2*Math.sin(time*(2.5+i)+i)):0;
  });
}
