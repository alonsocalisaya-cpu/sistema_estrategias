import { simplifyPolyline } from './waypoints.js';

export function segmentControls(points) {
  return points.slice(1).flatMap((b, index) => {
    const a = points[index];
    if (Math.hypot(b.x-a.x,b.y-a.y) < 1e-6) return [];
    return [{ index, point: { x:(a.x+b.x)/2,y:(a.y+b.y)/2 }, horizontal: Math.abs(a.y-b.y)<1e-6 }];
  });
}

// Always transform the gesture's original path, never the previous mouse frame.
export function moveSegment(points, index, pointer, split = false) {
  const path = points.map(point=>({...point})), a=path[index], b=path[index+1];
  if (!a || !b) return path;
  const horizontal=Math.abs(a.y-b.y)<1e-6;
  const axis=horizontal?'y':'x', along=horizontal?'x':'y';
  const position=pointer[axis];
  if (Math.abs(position-a[axis])<1e-6) return path;
  if (split || path.length === 2) {
    const first={...a,[along]:a[along]+(b[along]-a[along])/3};
    const last={...a,[along]:a[along]+(b[along]-a[along])*2/3};
    path.splice(index+1,0,first,{...first,[axis]:position},{...last,[axis]:position},last);
  } else {
    if (index === 0) path.splice(1,0,{...a,[axis]:position});
    else a[axis]=position;
    if (index+1 === points.length-1) path.splice(path.length-1,0,{...b,[axis]:position});
    else b[axis]=position;
  }
  return simplifyPolyline(path);
}

export function segmentWaypoints(points, index, pointer, split = false) {
  return moveSegment(points,index,pointer,split).slice(1,-1);
}
