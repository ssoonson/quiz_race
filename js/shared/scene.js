// 3D 장면 한 벌: 무대 + 경기 화면 + 카메라 감독 + 꽃가루 + 품질 조절 + 매 프레임 루프
import {THREE} from '../game/parts.js';
import {progressFor} from './rules.js';
import {obstacleX} from './run-obstacles.js';
function flatScene(mount,now){
 const canvas=document.createElement('canvas');
 canvas.style.cssText='width:100%;height:100%;display:block;background:#163538';canvas.setAttribute('aria-label','2D 경주 진행 상황');
 mount.replaceChildren(canvas);
 const ctx=canvas.getContext('2d'),hooks=[];
 const stage={courseGroup:new THREE.Group(),playerGroup:new THREE.Group(),setSky(){},setTrackShadows(){},shadows:false};
 const base=createRaceView(stage);
 let room,me='',pos,last=0;
 const view={...base,sync(next,id){base.sync(next,id);room=next;me=id},setLocal(s){pos=s;base.setLocal(s)}};
 function frame(time){
   requestAnimationFrame(frame);if(!room||time-last<32)return;
   const dt=Math.min(.4,(time-last)/1000);last=time;
   for(const fn of hooks)fn(dt,now());
   const w=mount.clientWidth,h=mount.clientHeight;
   if(!w||!h)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.font='bold 15px sans-serif';ctx.fillText('2D 경기',16,28);
   const track=view.track();if(!track)return;
   const run=room.settings.mode==='run',t=Math.max(0,(now()-view.runStartAt())/1000);
   if(run&&me&&pos){
    const px=x=>w/2+x*w/34,py=z=>h*.65+(z-pos.z)*h/42;
    ctx.fillStyle='#426368';ctx.fillRect(px(-13),0,w*26/34,h);
    ctx.fillStyle='white';ctx.fillRect(px(-13),py(track.finishZ),w*26/34,3);
    for(const ob of [...track.obstacles,...view.runObstacles()]){
      const x=obstacleX(ob,t),y=py(ob.z);
      ctx.fillStyle=ob.dodge?'#ff856b':'#ffe066';ctx.fillRect(px(x-ob.halfWidth),y-4,Math.max(5,ob.halfWidth*w/17),9)
    }
    ctx.fillStyle='#6cffe3';ctx.beginPath();ctx.arc(px(pos.x),py(pos.z),9+(pos.j||0)*2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='white';ctx.fillText('노랑 점프 · 빨강 피하기',18,52);return;
   }
   const items=Object.entries(room.players||{}).map(([id,p])=>({id,p,n:progressFor(p,room.settings,track.finishZ)})).sort((a,b)=>b.n-a.n);
   const height=Math.min(36,(h-50)/Math.max(items.length,1));
   ctx.font='bold '+Math.max(9,Math.min(16,height*.68))+'px sans-serif';
   items.forEach(({id,p,n},i)=>{const y=44+i*height;ctx.fillStyle=id===me?'#ffe472':'#fff';ctx.fillText(p.name||'참가자',12,y+height*.6,w*.25);ctx.fillRect(w*.31,y,w*.55*n,height*.65);ctx.fillText(Math.round(n*100)+'%',w*.88,y+height*.6,w*.11)});
 }
 requestAnimationFrame(frame);
 return {stage,view,onFrame:f=>hooks.push(f),confetti(){}};
}

import { createStage } from '../game/stage.js';
import { createCameraDirector } from '../game/camera.js';
import { createQualityController } from '../game/quality.js';
import { createEffects } from '../game/effects.js';
import { createRaceView } from '../game/race-view.js';
import { on } from '../core/events.js';

/**
 * @param mount 캔버스를 넣을 요소
 * @param getContext 매 프레임 카메라에 줄 정보를 돌려주는 함수
 *        → { mode: 'auto'|'overview'|'follow', phase: 'ready'|'countdown'|'running'|'finished', remaining, focusUid }
 * @param now 모두가 같은 기준으로 쓰는 현재 시각 함수
 */
export function createScene(mount, getContext, now) {
  if(new URLSearchParams(location.search).get('mode')==='2d')return flatScene(mount,now);
  let stage;
  try{stage=createStage(mount)}catch{return flatScene(mount,now)}
  const director = createCameraDirector(stage.camera);
  director.attachControls(stage.renderer.domElement);
  const quality = createQualityController(stage);
  const view = createRaceView(stage);
  const effects = createEffects(stage.scene);
  on('quality:changed', () => view.refreshShadows());

  const hooks = []; // 매 프레임 먼저 부를 함수들 (직접 조종 입력 처리 등)
  let last = 0;
  function frame(time) {
    requestAnimationFrame(frame);
    const rawDt = last ? Math.min(0.5, (time - last) / 1000) : 0;
    const dt = Math.min(0.1, rawDt);
    last = time;
    const ctx = getContext();
    for (const hook of hooks) hook(rawDt, now()); // 조종은 실제 흐른 시간으로 (느린 기기에서도 같은 속도)
    view.update(dt, now());
    effects.update(dt);
    quality.sample(dt, ctx.phase === 'running');
    if (view.track()) {
      director.update(Math.min(0.07, dt), {
        mode: ctx.mode,
        phase: ctx.phase,
        remaining: ctx.remaining,
        reducedMotion: false,
        track: view.track(),
        order: view.order(),
        focus: ctx.focusUid ? view.runner(ctx.focusUid) : undefined,
      });
    }
    view.updateLabels(stage.camera);
    stage.render();
  }
  requestAnimationFrame(frame);

  return {
    stage, view, director, effects,
    /** 매 프레임 호출할 함수 등록: fn(dt, now) */
    onFrame: (fn) => hooks.push(fn),
    /** 결승선에서 꽃가루 */
    confetti(count = 120) {
      const t = view.track();
      if (t) effects.burst(t.centerX(t.finishZ), 5, t.finishZ - 1, count);
    },
  };
}
