/* Author: Benliang_W. Coordinates are in metres, y north. Hull symbols are illustrative. */
(() => {
  'use strict';
  const tau=2*Math.PI, {sin,cos,hypot,max,min,atan2}=Math;
  const accent='#50ebc7', gold='#ffbd63', white='#dbeffc';
  class Chart {
    constructor(canvas) {this.el=canvas;this.g=canvas.getContext('2d');this.track=true;this.follow=true;this.history=[];}
    reset(){this.history.length=0;this.view=null;this.knob=null;}
    record(sim){
      this.history.push([...sim.boats.map(b=>[b.x,b.y]),[sim.target.x,sim.target.y]]);
      if(this.history.length>48)this.history.shift();
    }
    at(x,y){const v=this.view;return [v.mi+(x-v.x)*v.z,v.mj-(y-v.y)*v.z];}
    world(i,j){const v=this.view;return {x:v.x+(i-v.mi)/v.z,y:v.y-(j-v.mj)/v.z};}
    hit(x,y) {
      if(this.knob&&hypot(x-this.knob[0],y-this.knob[1])<13)return -1;
      let best=20,id=null;
      for(const a of this.objects){const d=hypot(x-a.x,y-a.y);if(d<best){best=d;id=a.id;}}
      return id;
    }
    draw(boats,t,selected,editing,drag=false,dt=0) {
      const ctx=this.g,w=this.el.clientWidth,h=this.el.clientHeight,ratio=min(2.5,window.devicePixelRatio||1);
      if(!w||!h)return;
      if(this.el.width!==Math.round(w*ratio)||this.el.height!==Math.round(h*ratio)){
        this.el.width=Math.round(w*ratio);this.el.height=Math.round(h*ratio);this.view=null;
      }
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.lineCap='round';ctx.lineJoin='round';
      const small=w<540, gx=w/2,gy=h/2+4;
      let cx=t.x,cy=t.y;
      if(editing&&this.view){
        cx=this.view.x;cy=this.view.y;
      }else if(!this.follow&&!editing){
        cx=(Math.max(t.x+37,...boats.map(b=>b.x))+Math.min(t.x-37,...boats.map(b=>b.x)))/2;
        cy=(Math.max(t.y+37,...boats.map(b=>b.y))+Math.min(t.y-37,...boats.map(b=>b.y)))/2;
      }
      let rx=max(43,abs(t.x-cx)+36),ry=max(43,abs(t.y-cy)+36);
      function abs(a){return Math.abs(a);}
      for (const b of boats) {rx=max(rx,abs(b.x-cx));ry=max(ry,abs(b.y-cy));}
      const z=max(.2,min((w/2-(small?33:70))/rx,(h/2-(small?63:75))/ry));
      if(!this.view)this.view={x:cx,y:cy,z,mi:gx,mj:gy};
      else if(!drag){
        const k=editing||!dt?1:1-Math.exp(-dt*10);
        this.view.x+=(cx-this.view.x)*k;this.view.y+=(cy-this.view.y)*k;
        this.view.z+=(z-this.view.z)*k;
      }
      const scale=this.view.z,[X,Y]=this.at(t.x,t.y);
      const line=(a,b,c,d,color,th=1,dash=[])=>{ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.strokeStyle=color;ctx.lineWidth=th;ctx.stroke();ctx.setLineDash([]);};
      const ring=(x,y,r,color,th=1,fill='',dash=[])=>{ctx.beginPath();ctx.arc(x,y,r,0,tau);if(fill){ctx.fillStyle=fill;ctx.fill();}if(color){ctx.strokeStyle=color;ctx.lineWidth=th;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);}};
      const label=(x,y,str,col,size=11,align='center',bold=500)=>{
        ctx.fillStyle=col;ctx.font=bold+' '+size+'px Menlo,Consolas,monospace';ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillText(str,x,y);
      };
      const bg=ctx.createRadialGradient(X,Y,0,X,Y,max(w,h)*.72);bg.addColorStop(0,'#10364a');bg.addColorStop(.63,'#0b2335');bg.addColorStop(1,'#081b2a');
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
      // Fixed world grid. Small crosses mark the major intersections.
      const g=scale*(scale<1.15?50:scale<2?20:10),[ox,oy]=this.at(0,0);
      for(let i=ox%g;i<w;i+=g)line(i,0,i,h,'#8ac4ea12',.8);
      for(let j=oy%g;j<h;j+=g)line(0,j,w,j,'#8ac4ea12',.8);
      for(let i=ox%(g*2);i<w;i+=2*g)for(let j=oy%(g*2);j<h;j+=2*g){
        line(i-2,j,i+2,j,'#a7d3fa27');line(i,j-2,i,j+2,'#a7d3fa27');
      }
      const R=30*scale;
      for(const r of [15,45,60])ring(X,Y,r*scale,'#8fcded30',.8,'',[2,5]);
      ring(X,Y,R,'#58d7bdad',1.15,'',[5,5]);
      if(this.track&&this.history.length>1){
        for(let j=0;j<=boats.length;j++){
          const c=j===boats.length?gold:boats[j].id===selected?accent:'#9dcbef';
          const path=this.history;ctx.strokeStyle=c;ctx.lineWidth=j===boats.length?1.8:1.5;
          for(let i=1;i<path.length;i+=5){
            ctx.beginPath();ctx.moveTo(...this.at(...path[i-1][j]));
            for(let k=i;k<min(path.length,i+5);k++)ctx.lineTo(...this.at(...path[k][j]));
            ctx.globalAlpha=.08+.72*i/path.length;ctx.stroke();
          }ctx.globalAlpha=1;
        }
      }
      const n=boats.length;
      this.objects=[];this.knob=null;
      const handle=(x,y,psi,color)=>{
        const r=small?32:43,px=x+r*cos(psi),py=y-r*sin(psi);
        line(x,y,px,py,color,1.25);ring(px,py,5,color,1.55,'#0e2735');ring(px,py,1.7,'',1,color);
        this.knob=[px,py];
      };
      this.objects.push({x:X,y:Y,id:0});
      const theta=t.course??atan2(t.vy,t.vx);
      if(!selected&&editing)handle(X,Y,theta,gold);
      else if(hypot(t.vx||0,t.vy||0)>0)line(X,Y,X+22*cos(theta),Y-22*sin(theta),gold,1.2);
      ring(X,Y,selected?13:17,gold,1.2,'#ffc56e19',[5,4]);
      ring(X,Y,5.7,'#ffdf9b',1.2,gold);
      if(!small&&R>65)label(X,Y+26,'TARGET',gold,10);
      for(let i=0;i<n;i++){
        const b=boats[i],chosen=selected===b.id,[x,y]=this.at(b.x,b.y);
        this.objects.push({x,y,id:b.id});
        const nearest=boats.reduce((d,q)=>q===b?d:min(d,hypot(q.x-b.x,q.y-b.y)*scale),Infinity);
        const size=max(.44,min(1.17,scale*.34,nearest/34)),col=chosen?accent:white;
        if(chosen){
          ring(x,y,19*size,accent,1.25,'#53e6ba16');
          if(editing)handle(x,y,b.psi,accent);
        }
        ctx.save();ctx.translate(x,y);ctx.rotate(-b.psi);ctx.scale(size,size);
        ctx.fillStyle='#06111e';ctx.strokeStyle=col;ctx.lineWidth=1;
        for(const y0 of [-5,2]){ctx.fillRect(-12,y0,3,3);ctx.strokeRect(-12,y0,3,3);}
        ctx.beginPath();ctx.moveTo(-10,-5.4);ctx.lineTo(3,-5.4);
        ctx.quadraticCurveTo(10,-4.7,15,0);ctx.quadraticCurveTo(10,4.7,3,5.4);ctx.lineTo(-10,5.4);ctx.closePath();
        ctx.fillStyle=col;ctx.fill();ctx.strokeStyle='#041a2e';ctx.lineWidth=1.1;ctx.stroke();
        ctx.fillStyle='#19415b';ctx.beginPath();ctx.moveTo(-5,-3);ctx.lineTo(4,-3);ctx.lineTo(6,0);ctx.lineTo(4,3);ctx.lineTo(-5,3);ctx.fill();
        line(2,-2.8,2,2.8,col,1.2);line(-7,-3.3,-7,3.3,'#5d8899',1.1);
        ctx.restore();
        const a=atan2(y-Y,x-X),rr=(chosen?29:24)*size;
        const shift=chosen&&editing&&cos(a+b.psi)>.68?.84:0;
        if(!small||chosen||scale>2.6)label(x+rr*cos(a+shift),y+rr*sin(a+shift),String(b.id).padStart(2,'0'),chosen?accent:'#bdd5e8',small?10:11);
      }
      const len=scale*(scale>6?5:scale>2?10:20),xm=w-18,ym=h-19;
      line(xm-len,ym,xm,ym,'#a7c6d9',1.3);for(const i of [xm-len,xm])line(i,ym-4,i,ym+2,'#a7c6d9',1.1);
      label(xm-len/2,ym-12,(scale>6?5:scale>2?10:20)+' m','#adccde',10);
      if(!small){
        const a=34,b=90;
        line(a,b-12,a,b+14,'#8eb3c7');line(a-4,b-4,a,b-12,'#c8e2f2');line(a+4,b-4,a,b-12,'#c8e2f2');
        label(a,b-23,'N','#accede',11);
      }
    }
  }
  globalThis.Chart=Chart;
})();
