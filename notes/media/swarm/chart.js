/* Author: Benliang_W. Coordinates are in metres, y north. Hull symbols are illustrative. */
(() => {
  'use strict';
  const tau=2*Math.PI, {sin,cos,hypot,max,min,atan2}=Math;
  const accent='#16857f', gold='#d97736', navy='#1e455f';
  class FleetChart {
    constructor(canvas) {this.el=canvas;this.g=canvas.getContext('2d');this.history=[];}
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
      const small=w<540, gx=w/2,gy=h/2;
      let cx=t.x,cy=t.y;
      if(drag&&this.view){
        cx=this.view.x;cy=this.view.y;
      }else {
        cx=(Math.max(t.x+37,...boats.map(b=>b.x))+Math.min(t.x-37,...boats.map(b=>b.x)))/2;
        cy=(Math.max(t.y+37,...boats.map(b=>b.y))+Math.min(t.y-37,...boats.map(b=>b.y)))/2;
      }
      let rx=abs(t.x-cx)+36,ry=abs(t.y-cy)+36;
      function abs(a){return Math.abs(a);}
      for (const b of boats) {rx=max(rx,abs(b.x-cx));ry=max(ry,abs(b.y-cy));}
      const z=min((w/2-(small?34:55))/rx,(h/2-(small?48:60))/ry);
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
      ctx.fillStyle='#f8fbfc';ctx.fillRect(0,0,w,h);
      const g=scale*(scale<.65?100:scale<1.4?50:scale<3?20:10),[ox,oy]=this.at(0,0);
      for(let i=ox%g;i<w;i+=g)line(i,0,i,h,'#e6eef1',.9);
      for(let j=oy%g;j<h;j+=g)line(0,j,w,j,'#e6eef1',.9);
      const R=30*scale;
      for(const r of [15,45])ring(X,Y,r*scale,'#c2d5dd',.85,'',[2,5]);
      ring(X,Y,R,'#6eafa9',1.2,'#b1dfd415',[5,5]);
      if(this.history.length>1){
        for(let j=0;j<=boats.length;j++){
          const c=j===boats.length?gold:boats[j].id===selected?accent:'#50a6ad';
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
        const r=small?29:42,px=x+r*cos(psi),py=y-r*sin(psi);
        line(x,y,px,py,color,1.25);ring(px,py,5,color,1.55,'#fff');ring(px,py,1.7,'',1,color);
        this.knob=[px,py];
      };
      this.objects.push({x:X,y:Y,id:0});
      const theta=t.course??atan2(t.vy,t.vx);
      if(!selected&&editing)handle(X,Y,theta,gold);
      else if(hypot(t.vx||0,t.vy||0)>0)line(X,Y,X+22*cos(theta),Y-22*sin(theta),gold,1.2);
      ring(X,Y,selected?13:17,gold,1.2,'#ffc56e19',[5,4]);
      ring(X,Y,5.7,'#fff',1.2,gold);
      if(!small&&R>65)label(X,Y+26,'TARGET','#a75a21',10);
      for(let i=0;i<n;i++){
        const b=boats[i],chosen=selected===b.id,[x,y]=this.at(b.x,b.y);
        this.objects.push({x,y,id:b.id});
        const nearest=boats.reduce((d,q)=>q===b?d:min(d,hypot(q.x-b.x,q.y-b.y)*scale),Infinity);
        const size=max(.40,min(1.12,scale*.39,nearest/30)),col=chosen?accent:navy;
        if(chosen){
          ring(x,y,19*size,accent,1.25,'#68b7bb22');
          if(editing)handle(x,y,b.psi,accent);
        }
        ctx.save();ctx.translate(x,y);ctx.rotate(-b.psi);ctx.scale(size,size);
        ctx.fillStyle='#fff';ctx.strokeStyle=col;ctx.lineWidth=1;
        for(const y0 of [-5,2]){ctx.fillRect(-12,y0,3,3);ctx.strokeRect(-12,y0,3,3);}
        ctx.beginPath();ctx.moveTo(-10,-5.4);ctx.lineTo(3,-5.4);
        ctx.quadraticCurveTo(10,-4.7,15,0);ctx.quadraticCurveTo(10,4.7,3,5.4);ctx.lineTo(-10,5.4);ctx.closePath();
        ctx.fillStyle=col;ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=1.1;ctx.stroke();
        ctx.fillStyle='#e1f1f4';ctx.beginPath();ctx.moveTo(-5,-3);ctx.lineTo(4,-3);ctx.lineTo(6,0);ctx.lineTo(4,3);ctx.lineTo(-5,3);ctx.fill();
        line(2,-2.8,2,2.8,col,1.2);line(-7,-3.3,-7,3.3,'#b1dfd4',1.1);
        ctx.restore();
        if(chosen||nearest>18){
          const rr=(chosen?19:15)*size+12;
          let a=atan2(y-Y,x-X);
          // Keep the label on the nearer side of the heading handle.
          if(chosen&&editing&&cos(a+b.psi)>cos(.9)){
            a=-b.psi+(sin(a+b.psi)<0?-.9:.9);
          }
          const tx=x+rr*cos(a),ty=y+rr*sin(a);
          const number=String(b.id).padStart(2,'0');
          ctx.font=(chosen?'bold ':'')+(small?10:11)+'px Menlo,Consolas,monospace';
          ctx.textAlign='center';ctx.textBaseline='middle';
          ctx.strokeStyle='#f8fbfc';ctx.lineWidth=3;
          ctx.strokeText(number,tx,ty);
          ctx.fillStyle=chosen?'#096d68':'#38596c';
          ctx.fillText(number,tx,ty);
        }
      }
      const units=scale>5?5:scale>2?10:scale>.85?20:scale>.4?50:100;
      const len=scale*units,xm=w-18,ym=h-14;
      line(xm-len,ym,xm,ym,'#627f8e',1.3);
      for(const i of [xm-len,xm])line(i,ym-4,i,ym+2,'#627f8e',1.1);
      label(xm-len/2,ym-12,units+' m','#506978',10);
      if(!small){
        const a=29,b=76;
        line(a,b-12,a,b+14,'#657f90');line(a-4,b-4,a,b-12,'#657f90');line(a+4,b-4,a,b-12,'#657f90');
        label(a,b-23,'N','#657f90',11);
      }
    }
  }
  globalThis.FleetChart=FleetChart;
})();
