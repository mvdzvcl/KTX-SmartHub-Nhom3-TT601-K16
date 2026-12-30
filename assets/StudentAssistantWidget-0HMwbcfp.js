import{r as h,j as e}from"./vendor-core-CUExqIrs.js";import{u as he,c as se,f as U,g as J}from"./index-CrqBt3GM.js";import{M as ue,S as me}from"./ShinyText-CUXLD8iN.js";import{A as pe,m as V}from"./vendor-motion-ChAZiXau.js";import{X as oe,J as ge,_ as xe,w as ve}from"./vendor-icons-Cv6pZYSB.js";import"./vendor-supabase-DHmcX3mF.js";import"./vendor-charts-BP4BDyt1.js";const G={idle:.065,listening:.44,thinking:.82,speaking:.94},be=`#version 300 es
precision highp float;
uniform float time;
uniform vec2 resolution;
uniform vec3 tint;
uniform vec3 light;
uniform vec2 cursor;
uniform vec4 motion;
uniform float intensity;
out vec4 color;

float grain(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x),
             mix(grain(i + vec2(0, 1)), grain(i + 1.0), f.x), f.y) - 0.5;
}

float haze(vec2 p) {
  mat2 m = mat2(1.69, 1.27, -1.27, 1.69);
  return noise(p) + 0.48 * noise(m*p) + 0.24 * noise(m*m*p) + 0.12 * noise(m*m*m*p);
}

float speechRipple(float a, float t, float energy) {
  float roll = sin(2.0*a + t*3.1 + 0.6*sin(2.4*t));
  float swell = sin(3.0*a - t*3.9 + 1.2*sin(1.9*t));
  float ripple = sin(5.0*a + t*5.8 + roll) + 0.5*sin(7.0*a - t*4.4 + swell);
  return (0.51 + 0.49*energy) * (0.038*roll + 0.045*swell + 0.019*ripple);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.x * 2.0 - 1.0;
  float t = time;
  float energy = motion.x, listen = motion.y, wave = motion.z, speak = motion.w;
  float small = 1.0 - smoothstep(36.0, 124.0, resolution.y);
  float radius = 0.84 + 0.024*listen + 0.006*sin(t*2.0) + energy*0.076 - 0.018*speak;
  float ripple = speechRipple(atan(uv.y, uv.x + 0.00001), t, energy);
  ripple *= speak * smoothstep(0.0, 0.68, length(uv));
  float peak = max(0.0, radius + ripple - 0.92);
  radius += ripple - peak * peak / (peak + 0.07);

  vec2 p = uv / radius;
  float phase = (5.1 - small*0.4)*p.x - 3.2*t + 0.34*sin(p.x*2.4 + t*1.6) - cursor.x*0.7;
  float crest = sin(phase);
  float swell = 0.5 + 0.5*sin(2.2*t);
  p /= vec2(1.0 + wave*0.032, 1.0 - wave*0.059);
  p.y -= wave * (0.03 + 0.019*swell) * crest;
  float d = length(p) - 1.0;
  float aa = max(1.0/resolution.x, 0.5*fwidth(d));
  float coverage = 1.0 - smoothstep(-aa, aa, d);
  if (coverage <= 0.0) { color = vec4(0.0); return; }

  vec3 mist = mix(light, vec3(1.0), 0.65);
  vec3 deep = tint * vec3(0.17, 0.14, 0.28);
  float z = sqrt(max(0.0, 1.0 - dot(p, p)));
  float arc = 1.0 - z;
  vec2 q = p - cursor * vec2(0.12, 0.16) * z;
  q *= 1.0 + 0.80*arc;
  float angle = (0.18 + 0.24*sin(0.82*t) + (0.56 + speak*0.32)*z) * (1.0 - 0.63*wave);
  q = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * q;
  float band = (0.23 + 0.094*swell) * sin(phase + 2.1*arc);
  q.y -= 0.54*arc;
  q.y += mix(0.24*sin(q.x*3.6 - t*1.3), -0.46*band, wave) - energy*0.22 + ripple*0.85;

  vec2 drift = vec2(haze(q*1.45 - vec2(t*0.42, 0.7)), haze(q*1.15 + vec2(2.0, t*0.36)));
  vec2 flow = q + 0.62*drift;
  float vapor = haze(flow*1.7 - vec2(0.31*t, 0.0));
  float wisps = haze(flow*vec2(2.6, 6.4) + vapor*0.78 - t*0.16);
  float h = q.y - 0.54*wave*band + (0.44*drift.y + 0.36*vapor + (1.0-small)*0.092*wisps)*(1.0 - 0.30*wave);

  float shade = 0.26*vapor + 0.35*drift.x - 0.18*drift.y;
  float offset = p.x + 0.27 + shade;
  float beam = exp(-1.85*offset*offset);
  float cloud = h + 0.072*wisps*(1.0-small) + 0.10*drift.y;
  float height = p.y + 0.61*drift.y + 0.15*vapor;
  vec3 air = mix(tint, light, 0.49 + 0.41*beam);
  vec3 sky = mix(air, tint*0.54, smoothstep(0.06, 1.57, height)*(0.77 + 0.23*wave));
  float density = smoothstep(-0.15, 0.28 + 0.06*wave, cloud);
  float scatter = smoothstep(-0.41, 0.16, h)*(1.0 - smoothstep(0.12, 0.68, cloud));
  sky = mix(sky, mist, (0.22 + 0.69*beam - 0.08*wave + 0.09*small)*scatter);

  float wake = p.y + 0.25 - 0.23*sin(phase + 0.84 + 2.3*arc) + 0.26*vapor;
  float fold = mix(h + 0.34 + 0.37*drift.x - 0.14*flow.x, wake, 0.55*wave);
  float front = smoothstep(-0.32, 0.13, fold);
  vec3 base = mix(deep, tint*0.94, smoothstep(-0.95, 0.0, h - shade));
  base = mix(base, light, 0.52*front*smoothstep(-0.45, 0.21, h + shade + 0.16));
  vec3 col = mix(base, sky, density);
  col = mix(col, deep, 0.44*(1.0-front));
  float layer = 1.0 - smoothstep(0.0, 0.21, abs(fold + 0.07*vapor));
  col = mix(col, light, layer*(0.035 + 0.20*beam));

  vec3 keyDir = normalize(vec3(-0.50, 0.58, 0.64) + vec3(cursor*0.14, 0.0));
  float key = dot(vec3(p, z), keyDir);
  float fill = smoothstep(-0.12, 0.98, dot(p, vec2(0.76, -0.65)));
  float rim = arc*arc;
  float diffuse = smoothstep(-0.18, 0.88, key + 0.10*shade);
  col *= 0.23 + 0.85*diffuse;
  col = mix(col, mist, 0.18*smoothstep(0.62, 1.0, key + 0.11*shade));
  col += tint * fill * (0.17 + 0.65*arc);
  col = mix(col, light, rim*(0.2 + 0.46*fill + 0.52*smoothstep(-0.31, 0.65, key)));
  col = pow(max(col, vec3(0.001)), vec3(1.0 / max(0.01, intensity)));
  col += (grain(gl_FragCoord.xy) - 0.5) * 0.068 * (1.0-small);
  color = vec4(clamp(col, 0.0, 1.0) * coverage, coverage);
}`,we=`#version 300 es
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;function ye(a){const i=a.createProgram();if(!i)return null;const b=(m,T)=>{const p=a.createShader(m);p&&(a.shaderSource(p,T),a.compileShader(p),a.attachShader(i,p),a.deleteShader(p))};return b(a.VERTEX_SHADER,we),b(a.FRAGMENT_SHADER,be),a.linkProgram(i),a.getProgramParameter(i,a.LINK_STATUS)?(a.useProgram(i),i):(a.deleteProgram(i),null)}const re=a=>{const i=a.replace("#",""),b=parseInt(i.length===3?Array.from(i,m=>m+m).join(""):i,16);return[(b>>16&255)/255,(b>>8&255)/255,(b&255)/255]};function le({state:a="thinking",level:i,size:b=204,color:m="#2852f5",highlight:T="#7ec9ff",speed:p=1,intensity:z=1,sensitivity:L=1,followPointer:X=!0,paused:A=!1,onClick:g,ariaLabel:C,className:F=""}){const D=!!g,$=h.useRef(null),u=h.useRef({state:a,level:i,color:m,highlight:T,speed:p,intensity:z,sensitivity:L,followPointer:X,paused:A}),k=h.useRef(()=>{});h.useEffect(()=>{u.current={state:a,level:i,color:m,highlight:T,speed:p,intensity:z,sensitivity:L,followPointer:X,paused:A},k.current()},[a,i,m,T,p,z,L,X,A]),h.useEffect(()=>{const c=$.current;if(!c)return;const d=c.getContext("webgl2",{antialias:!1,depth:!1});if(!d)return;const E=window.matchMedia("(prefers-reduced-motion: reduce)");let j=!0,_=0,q=0,P=0,t=0,n=0,o=0,x=0,f=null,w={},I=G[u.current.state]??G.thinking,M=+(u.current.state==="listening"),H=+(u.current.state==="thinking"),y=+(u.current.state==="speaking"),B=0,R=u.current;const s=()=>{cancelAnimationFrame(_),_=0,q=0},N=r=>{if(_=0,!j||!f)return;const l=u.current,v=E.matches||l.paused,Q=q?Math.min(.05,(r-q)/1e3):.016,ae=l.paused&&q!==0&&R.state===l.state&&R.level===l.level,S=v?+!ae:1-Math.exp(-Q*7.5);q=r,R=l,I+=((G[l.state]??G.thinking)-I)*S,M+=(+(l.state==="listening")-M)*S,H+=(+(l.state==="thinking")-H)*S,y+=(+(l.state==="speaking")-y)*S;const ce=.16+.68*Math.abs(Math.sin(8*P)*Math.sin(5.4*P+.72)),de=l.level??y*ce+M*(.24+.15*Math.sin(P*5)),fe=Math.max(0,Math.min(1,de*l.sensitivity));ae||(B+=(fe-B)*(v?1:1-Math.exp(-Q*16))),v||(P+=Q*I*l.speed),o+=((l.followPointer&&!v?t:0)-o)*S,x+=((l.followPointer&&!v?n:0)-x)*S,d.uniform1f(w.time,P),d.uniform2f(w.cursor,o,x),d.uniform4f(w.motion,B,M,H,y),d.drawArrays(d.TRIANGLES,0,3),v||(_=requestAnimationFrame(N))},O=()=>{if(!f)return;const r=u.current;d.uniform1f(w.intensity,r.intensity),d.uniform3fv(w.tint,re(r.color)),d.uniform3fv(w.light,re(r.highlight)),j&&!_&&(_=requestAnimationFrame(N))},Y=()=>{if(!f)return;const r=c.clientWidth,l=r<100?3:Math.min(devicePixelRatio,2),v=Math.max(1,Math.min(900,Math.round(r*l)));c.width=c.height=v,d.viewport(0,0,v,v),d.uniform2f(w.resolution,v,r),O()},W=()=>{if(f=ye(d),!!f){w={};for(const r of["time","intensity","resolution","tint","light","cursor","motion"])w[r]=d.getUniformLocation(f,r);Y(),c.dataset.ready=""}},Z=r=>{r.preventDefault(),s(),f=null,delete c.dataset.ready},ee=r=>{if(!u.current.followPointer||E.matches)return;const l=c.getBoundingClientRect();t=(r.clientX-l.left)/l.width*2-1,n=1-(r.clientY-l.top)/l.height*2},te=()=>{t=n=0},ne=new ResizeObserver(Y),ie=new IntersectionObserver(r=>{j=r[r.length-1].isIntersecting,j?O():s()});return W(),k.current=O,ne.observe(c),ie.observe(c),E.addEventListener("change",O),c.addEventListener("webglcontextlost",Z),c.addEventListener("webglcontextrestored",W),c.addEventListener("pointermove",ee),c.addEventListener("pointerleave",te),()=>{k.current=()=>{},s(),ne.disconnect(),ie.disconnect(),E.removeEventListener("change",O),c.removeEventListener("webglcontextlost",Z),c.removeEventListener("webglcontextrestored",W),c.removeEventListener("pointermove",ee),c.removeEventListener("pointerleave",te),f&&(d.useProgram(null),d.deleteProgram(f))}},[D]);const K=D?"button":"div";return e.jsxs(K,{type:g?"button":void 0,role:g?void 0:"img","aria-label":C??`Assistant ${a}`,onClick:g,className:`group relative [container-type:inline-size] block max-w-full aspect-square rounded-full p-0 border-0 bg-transparent outline-offset-2 [&:is(button)]:cursor-pointer focus-visible:[outline:1px_solid_color-mix(in_srgb,currentColor_40%,transparent)] [-webkit-tap-highlight-color:transparent] ${F}`,style:{width:b,"--so-low":m,"--so-high":T},children:[e.jsx("span",{"aria-hidden":"true",className:"pointer-events-none absolute inset-[14%] rounded-full motion-safe:transition-opacity motion-safe:duration-500",style:{opacity:a==="listening"?1:0,boxShadow:"0 -4cqw 18cqw 2cqw var(--so-high), 0 4cqw 22cqw 3cqw var(--so-low)"}}),e.jsx("canvas",{ref:$,"aria-hidden":"true",className:"relative block size-full bg-[radial-gradient(closest-side,var(--so-high)_13%,var(--so-low)_84%,transparent_85%)] data-[ready]:bg-none motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-[:is(button):active]:scale-[.94]"})]})}const ke=["Tháng này nợ bao nhiêu?","Phòng mình có những ai?","Mấy giờ đóng cổng KTX?","Giá điện nước & Wifi?","Tình trạng sửa chữa & phiếu cổng"],$e=()=>{var P;const{user:a,currentStudent:i,contracts:b,invoices:m,maintenanceRequests:T,passRequests:p,setActivePage:z,getRoomById:L,getBuildingById:X,getRoomOccupants:A}=he(),[g,C]=h.useState(!1),[F,D]=h.useState(""),[$,u]=h.useState(!1),k=h.useRef(null);h.useEffect(()=>()=>{k.current!==null&&window.clearTimeout(k.current)},[]);const[K,c]=h.useState(()=>typeof window<"u"?window.innerWidth<768:!1);h.useEffect(()=>{const t=window.matchMedia("(max-width: 767px)"),n=()=>c(t.matches);return n(),t.addEventListener("change",n),()=>t.removeEventListener("change",n)},[]);const[d,E]=h.useState([{id:"welcome",sender:"bot",text:"Xin chào! Mình là Trợ lý ảo KTX SmartHub 24/7. Bạn có thể hỏi nhanh về hóa đơn, chia tiền phòng, giờ đóng cổng 23:00, bạn cùng phòng hoặc phiếu xin về muộn nhé!"}]),j=h.useRef(null);if(h.useEffect(()=>{j.current&&(j.current.scrollTop=j.current.scrollHeight)},[d,$,g]),(a==null?void 0:a.role)!=="student")return null;const _=t=>{const n=t.toLowerCase(),o=i!=null&&i.roomId?L(i.roomId):void 0,x=o?X(o.buildingId):void 0,f=o?A(o.id):[],I=(o?m.filter(s=>s.roomId===o.id).sort((s,N)=>N.month.localeCompare(s.month)):[]).filter(s=>s.status!=="paid"),M=I.reduce((s,N)=>s+N.totalAmount,0),H=Math.round(M/Math.max(1,f.length)),y=i?b.find(s=>s.studentId===i.id&&s.status!=="terminated"):void 0,B=i?T.filter(s=>(s.studentId===i.id||s.roomId===i.roomId)&&s.status!=="resolved"):[],R=i?p.filter(s=>s.studentId===i.id):[];if(n.includes("nợ")||n.includes("tiền")||n.includes("hóa đơn")||n.includes("qr"))return M>0?{text:`Phòng ${(o==null?void 0:o.code)??""} hiện còn ${I.length} hóa đơn chưa đóng với tổng ${U(M)} (chia đều ${f.length} người ≈ ${U(H)}/bạn). Hạn đóng gần nhất: ${J(I[0].dueDate)}.`,actionLabel:"Mở cổng thanh toán VietQR",actionPage:"billing"}:{text:`Tuyệt vời! Phòng ${(o==null?void 0:o.code)??""} hiện không còn công nợ hóa đơn nào tồn đọng.`,actionLabel:"Xem lịch sử hóa đơn",actionPage:"billing"};if(n.includes("phòng")||n.includes("bạn")||n.includes("ai")){const s=f.map(N=>`${N.fullName} (${N.className})`).join(", ");return{text:o?`Bạn đang ở Phòng ${o.code} (${(x==null?void 0:x.name)??""}, Tầng ${o.floor}) — loại ${o.type} giường, hiện có ${f.length}/${o.capacity} bạn: ${s}.`:"Bạn hiện chưa được xếp phòng nội trú. Hãy gửi đơn đăng ký để Ban quản lý hỗ trợ nhé!",actionLabel:"Xem sơ đồ phòng & bạn ở",actionPage:"rooms"}}return n.includes("cổng")||n.includes("giờ")||n.includes("muộn")||n.includes("khách")?{text:`Giờ giới nghiêm KTX là 23:00 – 05:00 hàng ngày. Nếu có lịch học/làm thêm về sau 23:00 hoặc có phụ huynh lên thăm, bạn hãy tạo Phiếu điện tử (hiện bạn có ${R.length} phiếu) để bảo vệ quét mã QR qua cổng nhé!`,actionLabel:"Mở mục Xin về muộn / Khách thăm",actionPage:"operations"}:n.includes("điện")||n.includes("nước")||n.includes("wifi")||n.includes("giá")?{text:"Đơn giá KTX hiện hành: Điện 3.500 đ/kWh · Nước 15.000 đ/m³ · Dịch vụ & Wifi 6 tốc độ cao: 120.000 đ/phòng/tháng. Hotline kỹ thuật mạng: 024 3868 6016.",actionLabel:"Xem chi tiết hóa đơn",actionPage:"billing"}:n.includes("sửa")||n.includes("hỏng")||n.includes("phiếu")||n.includes("bảo trì")?{text:`Phòng bạn đang có ${B.length} yêu cầu sửa chữa chưa hoàn tất và ${R.length} phiếu ra vào/khách thăm (${R.filter(s=>s.status==="approved").length} đã duyệt).`,actionLabel:"Theo dõi tiến độ ngay",actionPage:"operations"}:n.includes("hợp đồng")||n.includes("gia hạn")||n.includes("hạn")?{text:y?`Hợp đồng ${y.contractCode} của bạn có hiệu lực từ ${J(y.startDate)} đến ${J(y.endDate)}, tiền cọc ${U(y.deposit)}.`:"Chưa tìm thấy hợp đồng nội trú đang hiệu lực.",actionLabel:"Xem hồ sơ & hợp đồng",actionPage:"students"}:{text:`Mình đã ghi nhận câu hỏi "${t}". Bạn có thể chọn nhanh các chủ đề như công nợ VietQR, bạn cùng phòng, giờ đóng cổng 23:00, sửa chữa CSVC hoặc phiếu xin về muộn nhé!`,actionLabel:"Về Tổng quan Sinh viên",actionPage:"dashboard"}},q=t=>{const n=t.trim();if(!n)return;const o={id:`u-${Date.now()}`,sender:"user",text:n};E(x=>[...x,o]),D(""),u(!0),k.current!==null&&window.clearTimeout(k.current),k.current=window.setTimeout(()=>{const x=_(n);E(f=>[...f,{id:`b-${Date.now()}`,sender:"bot",...x}]),u(!1)},420)};return e.jsxs("div",{className:"fixed bottom-[76px] right-3 z-40 flex flex-col items-end md:bottom-5 md:right-5",children:[e.jsx(pe,{children:g&&e.jsxs(V.div,{initial:{opacity:0,y:20,scale:.92},animate:{opacity:1,y:0,scale:1},exit:{opacity:0,y:16,scale:.94},transition:{type:"spring",stiffness:320,damping:26},className:"mb-3 flex h-[440px] max-h-[68vh] w-[356px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-[#1d4ed8]/25 bg-white shadow-[0_24px_60px_-14px_rgba(15,23,42,0.38)] dark:border-[#4f7cff]/30 dark:bg-[#11141c] md:h-[480px]",children:[e.jsxs("div",{className:"flex items-center justify-between bg-gradient-to-r from-[#0e1f4c] via-[#1d4ed8] to-[#2563eb] px-4 py-3.5 text-white",children:[e.jsxs("div",{className:"flex items-center gap-2.5",children:[e.jsxs("div",{className:"relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#071433]/65 ring-1 ring-sky-300/35",children:[K?e.jsx("span",{className:"h-6 w-6 rounded-full bg-[radial-gradient(circle_at_30%_30%,#e0f2fe,#38bdf8_55%,#1d4ed8)] shadow-[0_0_14px_#38bdf8]"}):e.jsx(le,{size:32,state:$?"thinking":"listening",color:"#38bdf8",highlight:"#e0f2fe",followPointer:!0}),e.jsx("span",{className:"absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#1d4ed8] bg-emerald-400"})]}),e.jsxs("div",{children:[e.jsx("p",{className:"text-sm font-medium leading-tight",children:"Trợ lý ảo KTX 24/7"}),e.jsxs("p",{className:"text-[11px] text-sky-200",children:["Đọc dữ liệu trực tiếp · Phòng ",i!=null&&i.roomId?(P=L(i.roomId))==null?void 0:P.code:"KTX"]})]})]}),e.jsx("button",{type:"button",onClick:()=>C(!1),"aria-label":"Đóng trợ lý KTX",className:"rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white",children:e.jsx(oe,{className:"h-4 w-4"})})]}),e.jsxs("div",{ref:j,className:"flex-1 space-y-3 overflow-y-auto bg-[#f8fafc] p-3.5 dark:bg-[#0b0d14]",children:[d.map(t=>e.jsx(V.div,{initial:{opacity:0,y:8,scale:.97},animate:{opacity:1,y:0,scale:1},transition:{duration:.24},className:se("flex flex-col",t.sender==="user"?"items-end":"items-start"),children:e.jsxs("div",{className:se("max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs",t.sender==="user"?"rounded-br-sm bg-[#1d4ed8] text-white":"rounded-bl-sm border border-[#111827]/[0.07] bg-white text-[#111827] dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24] dark:text-[#eef0f5]"),children:[e.jsx("p",{children:t.text}),t.actionLabel&&t.actionPage&&e.jsxs("button",{type:"button",onClick:()=>{z(t.actionPage),C(!1)},className:"mt-2 inline-flex items-center gap-1 rounded-lg bg-[#1d4ed8]/10 px-2.5 py-1 text-[11px] font-medium text-[#1d4ed8] transition-colors hover:bg-[#1d4ed8]/20 dark:bg-[#4f7cff]/20 dark:text-[#93b4ff]",children:[e.jsx("span",{children:t.actionLabel}),e.jsx(ge,{className:"h-3 w-3"})]})]})},t.id)),$&&e.jsx("div",{className:"flex items-center gap-1.5 rounded-2xl border border-[#111827]/[0.06] bg-white px-3.5 py-2.5 w-fit dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]",children:[0,1,2].map(t=>e.jsx(V.span,{animate:{y:[0,-4,0]},transition:{duration:.6,delay:t*.14,repeat:1/0},className:"h-1.5 w-1.5 rounded-full bg-[#1d4ed8] dark:bg-[#7da3ff]"},t))})]}),e.jsx("div",{className:"flex gap-1.5 overflow-x-auto border-t border-[#111827]/[0.06] bg-white px-3 py-2 dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c]",children:ke.map(t=>e.jsx("button",{type:"button",onClick:()=>q(t),className:"shrink-0 rounded-full border border-[#1d4ed8]/20 bg-[#eff6ff] px-2.5 py-1 text-[11px] font-medium text-[#1d4ed8] transition-colors hover:bg-[#dbeafe] dark:border-[#4f7cff]/30 dark:bg-[#1a243d] dark:text-[#93b4ff]",children:t},t))}),e.jsxs("form",{onSubmit:t=>{t.preventDefault(),q(F)},className:"flex items-center gap-2 border-t border-[#111827]/[0.08] bg-white p-2.5 dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c]",children:[e.jsx("input",{type:"text",value:F,onChange:t=>D(t.target.value),placeholder:"Hỏi về công nợ, phòng, giờ đóng cổng...",className:"flex-1 rounded-xl border border-[#111827]/[0.10] bg-[#f8fafc] px-3 py-2 text-xs text-[#111827] outline-none focus:border-[#1d4ed8] focus:bg-white dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24] dark:text-[#eef0f5]"}),e.jsx(V.button,{type:"submit",whileHover:{scale:1.06},whileTap:{scale:.94},"aria-label":"Gửi tin nhắn",className:"flex h-9 w-9 items-center justify-center rounded-xl bg-[#1d4ed8] text-white shadow-sm hover:bg-[#1e40af]",children:e.jsx(xe,{className:"h-4 w-4"})})]})]})}),e.jsx(ue,{disabled:K,padding:52,magnetStrength:2.8,tilt:5,scale:1.03,children:e.jsxs(V.button,{type:"button",onClick:()=>C(t=>!t),whileTap:{scale:.95},"aria-label":g?"Thu gọn trợ lý KTX":"Mở Trợ lý KTX 24/7",className:"group relative flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0e1f4c] via-[#1d4ed8] to-[#0284c7] p-2 sm:py-2 sm:pl-2.5 sm:pr-4 text-sm font-semibold text-white shadow-[0_14px_34px_-8px_rgba(37,99,235,0.78)] ring-2 ring-sky-300/35",children:[e.jsx("span",{className:"relative flex h-7 w-7 items-center justify-center rounded-full bg-[#061029]/60",children:g?e.jsx(oe,{className:"h-4 w-4 text-sky-200"}):K?e.jsx("span",{className:"h-5 w-5 rounded-full bg-[radial-gradient(circle_at_30%_30%,#ffffff,#38bdf8_55%,#1d4ed8)] shadow-[0_0_10px_#38bdf8]"}):e.jsx(le,{size:26,state:$?"thinking":"idle",color:"#38bdf8",highlight:"#ffffff",followPointer:!0})}),e.jsxs("span",{className:"relative hidden items-center gap-1.5 sm:inline-flex",children:[g?"Thu gọn":e.jsx(me,{text:"Trợ lý KTX 24/7",color:"#e0f2fe",shineColor:"#ffffff",speed:2.6}),!g&&e.jsx(ve,{className:"h-3.5 w-3.5 text-amber-300"})]})]})})]})};export{$e as StudentAssistantWidget};
