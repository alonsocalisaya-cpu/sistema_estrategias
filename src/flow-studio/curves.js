// Geometry and samples share the same controls, so labels follow the visible curve.
export function curveGeometry(start, end, startSide, endSide, waypoints = []) {
  const points = [start];
  const sample = (a, b, c, d) => {
    for (let i=1; i<=40; i++) {
      const t=i/40, u=1-t;
      points.push(d ? {x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y} : {x:u*u*a.x+2*u*t*b.x+t*t*c.x,y:u*u*a.y+2*u*t*b.y+t*t*c.y});
    }
  };
  if (!waypoints.length) {
    const distance=Math.max(50,Math.abs(end.x-start.x)/2);
    const offset=(point,side)=>({x:point.x+(side==='right'?distance:side==='left'?-distance:0),y:point.y+(side==='bottom'?distance:side==='top'?-distance:0)});
    const a=offset(start,startSide),b=offset(end,endSide);
    sample(start,a,b,end);
    return {d:`M${start.x} ${start.y} C${a.x} ${a.y}, ${b.x} ${b.y}, ${end.x} ${end.y}`,points};
  }
  let origin=start, control=waypoints[0], d=`M${start.x} ${start.y}`;
  const destinations=[...waypoints.slice(1),end];
  destinations.forEach((target,index)=>{
    d+=index ? ` T${target.x} ${target.y}` : ` Q${control.x} ${control.y} ${target.x} ${target.y}`;
    sample(origin,control,target);
    control={x:2*target.x-control.x,y:2*target.y-control.y}; origin=target;
  });
  return {d,points};
}
