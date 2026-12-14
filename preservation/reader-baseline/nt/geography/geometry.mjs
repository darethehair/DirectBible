export const Z=11, WORLD=256*2**Z;
export function project([lon,lat]){const phi=lat*Math.PI/180;return [(lon+180)/360*WORLD,(1-Math.asinh(Math.tan(phi))/Math.PI)/2*WORLD]}
export function extent([w,s,e,n]){const [x,y]=project([w,n]),[right,bottom]=project([e,s]);return {x,y,w:right-x,h:bottom-y}}
export function local(point,box){const [x,y]=project(point);return [x-box.x,y-box.y]}
export function clampView(v,b){const w=Math.min(b.w,Math.max(b.w/4,v.w)),h=w*b.h/b.w;return {x:Math.max(0,Math.min(b.w-w,v.x)),y:Math.max(0,Math.min(b.h-h,v.y)),w,h}}
export function tileRange(b){return {x0:Math.floor(b.x/256),y0:Math.floor(b.y/256),x1:Math.floor((b.x+b.w)/256),y1:Math.floor((b.y+b.h)/256)}}
export function elevation(r,g,b){return r*256+g+b/256-32768}
export function kmPerPixel(lat){return 40075.0167*Math.cos(lat*Math.PI/180)/WORLD}

/* All views use the local Galilee projection origin, including negative offsets. */
export function contextExtent(bounds,b){const e=extent(bounds);const ratio=b.w/b.h,w=Math.min(e.w,e.h*ratio),h=w/ratio;return {x:e.x-b.x+(e.w-w)/2,y:e.y-b.y+(e.h-h)/2,w,h}}
export function clampAtlas(v,b,outer){const w=Math.min(outer.w,Math.max(b.w/4,v.w)),h=w*b.h/b.w;return {x:Math.max(outer.x,Math.min(outer.x+outer.w-w,v.x)),y:Math.max(outer.y,Math.min(outer.y+outer.h-h,v.y)),w,h}}
export function centeredAtlas(point,width,b,outer){const w=Math.min(outer.w,Math.max(b.w/4,width)),h=w*b.h/b.w;return clampAtlas({x:point[0]-w/2,y:point[1]-h/2,w},b,outer)}
export function scaleBarKm(width,lat){const target=width*kmPerPixel(lat)*.17,power=10**Math.floor(Math.log10(target));return ([1,2,5].filter(n=>n*power<=target).at(-1)||1)*power}
export function latitudeAt(y){return Math.atan(Math.sinh(Math.PI*(1-2*y/WORLD)))*180/Math.PI}
