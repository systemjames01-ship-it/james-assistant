const finite = (value, name) => {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error("Parâmetro numérico inválido: " + name);
  return number;
};
const positive = (value, name) => {
  const number = finite(value, name);
  if (number <= 0) throw new Error(name + " deve ser maior que zero.");
  return number;
};
const round = value => Number(value.toFixed(6));

export function runSpecialistOperation(body = {}) {
  const module = String(body.module || "").trim().toLowerCase();
  const operation = String(body.operation || "").trim().toLowerCase();
  const p = body.parameters && typeof body.parameters === "object" ? body.parameters : {};
  let result;
  let unit = "";
  let explanation = "";
  if (module === "mathematics") {
    if (operation === "quadratic") {
      const a = finite(p.a, "a"), b = finite(p.b, "b"), c = finite(p.c, "c");
      if (a === 0) throw new Error("O coeficiente a não pode ser zero.");
      const delta = b*b - 4*a*c;
      result = { delta: round(delta), roots: delta < 0 ? [] : delta === 0 ? [round(-b/(2*a))] : [round((-b+Math.sqrt(delta))/(2*a)), round((-b-Math.sqrt(delta))/(2*a))] };
      explanation = "Resolução da equação quadrática pelo discriminante.";
    } else if (operation === "statistics") {
      const values = p.values;
      if (!Array.isArray(values) || values.length < 1 || values.length > 10000) throw new Error("Informe de 1 a 10.000 valores.");
      const nums = values.map((v,i)=>finite(v,"values["+i+"]")).sort((a,b)=>a-b);
      const mean = nums.reduce((s,v)=>s+v,0)/nums.length;
      const middle = Math.floor(nums.length/2);
      result = { count: nums.length, mean: round(mean), median: round(nums.length%2 ? nums[middle] : (nums[middle-1]+nums[middle])/2), min: nums[0], max: nums.at(-1), populationStdDev: round(Math.sqrt(nums.reduce((s,v)=>s+(v-mean)**2,0)/nums.length)) };
      explanation = "Estatística descritiva da amostra fornecida.";
    } else throw new Error("Operação matemática não suportada.");
    return { ok:true, module, operation, result, explanation, limitations:["Resultado numérico determinístico; confira unidades e premissas do problema."] };
  }
  if (module === "physics-engineering" || module === "physics-simulation" || module === "electronics") {
    if (operation === "force") {
      result = positive(p.massKg,"massKg") * finite(p.accelerationMps2,"accelerationMps2"); unit="N"; explanation="Segunda lei de Newton: F = m·a.";
    } else if (operation === "kinetic_energy") {
      result = 0.5*positive(p.massKg,"massKg")*finite(p.velocityMps,"velocityMps")**2; unit="J"; explanation="Energia cinética: Ec = ½·m·v².";
    } else if (operation === "potential_energy") {
      result = positive(p.massKg,"massKg")*finite(p.gravityMps2 ?? 9.80665,"gravityMps2")*finite(p.heightM,"heightM"); unit="J"; explanation="Energia potencial gravitacional: Ep = m·g·h.";
    } else if (operation === "momentum") {
      result = positive(p.massKg,"massKg")*finite(p.velocityMps,"velocityMps"); unit="kg·m/s"; explanation="Quantidade de movimento: p = m·v.";
    } else if (operation === "density") {
      result = positive(p.massKg,"massKg")/positive(p.volumeM3,"volumeM3"); unit="kg/m³"; explanation="Densidade média: ρ = m/V.";
    } else if (operation === "pressure") {
      result = finite(p.forceN,"forceN")/positive(p.areaM2,"areaM2"); unit="Pa"; explanation="Pressão média: P = F/A.";
    } else if (operation === "speed") {
      result = finite(p.distanceM,"distanceM")/positive(p.timeS,"timeS"); unit="m/s"; explanation="Velocidade média: v = Δs/Δt.";
    } else if (operation === "acceleration") {
      result = (finite(p.finalVelocityMps,"finalVelocityMps")-finite(p.initialVelocityMps,"initialVelocityMps"))/positive(p.timeS,"timeS"); unit="m/s²"; explanation="Aceleração média: a = Δv/Δt.";
    } else if (operation === "ohms_law") {
      const known = ["voltageV","currentA","resistanceOhm"].filter(k=>p[k]!==undefined);
      if (known.length !== 2) throw new Error("Informe exatamente dois entre voltageV, currentA e resistanceOhm.");
      const [a,b] = known;
      if (a==="voltageV"&&b==="currentA") { result={resistanceOhm:round(finite(p.voltageV,"voltageV")/positive(p.currentA,"currentA"))}; }
      else if (a==="voltageV"&&b==="resistanceOhm") { result={currentA:round(finite(p.voltageV,"voltageV")/positive(p.resistanceOhm,"resistanceOhm"))}; }
      else { result={voltageV:round(finite(p.currentA,"currentA")*positive(p.resistanceOhm,"resistanceOhm"))}; }
      explanation="Lei de Ohm: V = I·R."; 
    } else if (operation === "electrical_power") {
      result = finite(p.voltageV,"voltageV")*finite(p.currentA,"currentA"); unit="W"; explanation="Potência elétrica: P = V·I.";
    } else if (operation === "motion_simulation") {
      const x0=finite(p.initialPositionM ?? 0,"initialPositionM"), v0=finite(p.initialVelocityMps,"initialVelocityMps"), a=finite(p.accelerationMps2,"accelerationMps2"), duration=positive(p.durationS,"durationS"), steps=Math.max(2,Math.min(101,Math.floor(finite(p.steps ?? 11,"steps"))));
      result=Array.from({length:steps},(_,i)=>{const t=duration*i/(steps-1);return {timeS:round(t),positionM:round(x0+v0*t+0.5*a*t*t),velocityMps:round(v0+a*t)};});
      unit="m, m/s"; explanation="Simulação cinemática 1D com aceleração constante; não inclui resistência do ar ou limites mecânicos.";
    } else throw new Error("Operação de física/engenharia não suportada.");
    if (typeof result === "number") result=round(result);
    return { ok:true,module,operation,result,unit,explanation,limitations:["Modelo idealizado; não substitui medição, validação experimental nem análise profissional de segurança."] };
  }
  if (module === "robotics-simulation" && operation === "two_link_arm") {
    const l1=positive(p.link1Mm,"link1Mm"), l2=positive(p.link2Mm,"link2Mm");
    const a1=finite(p.joint1Deg,"joint1Deg")*Math.PI/180, a2=finite(p.joint2Deg,"joint2Deg")*Math.PI/180;
    const x=l1*Math.cos(a1)+l2*Math.cos(a1+a2), y=l1*Math.sin(a1)+l2*Math.sin(a1+a2);
    result={endEffectorMm:{x:round(x),y:round(y)},joint1Deg:round(p.joint1Deg),joint2Deg:round(p.joint2Deg),reachMm:round(Math.hypot(x,y)),maximumReachMm:round(l1+l2)};
    explanation="Cinemática direta de braço planar de dois elos; calcula a posição da extremidade a partir dos ângulos articulares.";
    return {ok:true,module,operation,result,unit:"mm, graus",explanation,limitations:["Simulação matemática 2D; não controla hardware, não considera colisões, torque, folgas, dinâmica ou limites reais das juntas."]};
  }
  if (module === "cad-3d" && operation === "box") {
    const x=positive(p.widthMm,"widthMm"), y=positive(p.depthMm,"depthMm"), z=positive(p.heightMm,"heightMm");
    if ([x,y,z].some(v=>v>10000)) throw new Error("Dimensões máximas: 10.000 mm.");
    const scad = `\$fn = 48;\n// Modelo paramétrico gerado pelo Jâmes\ncube([${x}, ${y}, ${z}]);\n`;
    return {ok:true,module,operation,result:{format:"OpenSCAD",dimensionsMm:{width:x,depth:y,height:z},volumeMm3:round(x*y*z),source:scad},explanation:"Modelo CAD paramétrico simples em OpenSCAD, pronto para abrir e renderizar.",limitations:["Geometria conceitual; não inclui tolerâncias, materiais, análise estrutural ou certificação."]};
  }
  throw new Error("Módulo ou operação não disponível neste motor.");
}

export function specialistOperations() {
  return {
    mathematics:["quadratic","statistics"],
    "physics-engineering":["force","kinetic_energy","potential_energy","momentum","density","pressure","speed","acceleration"],
    "physics-simulation":["motion_simulation"],
    "robotics-simulation":["two_link_arm"],
    electronics:["ohms_law","electrical_power"],
    "cad-3d":["box"]
  };
}
