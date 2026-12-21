import {start} from './browser.mjs';
const {page,browser} =await start();
const save=async (name)=>page.screenshot({path:'/tmp/nit-recon/b-'+name+'.jpg',quality:89});
await save("original");
console.log(await page.evaluate(()=>{let a=window.__tg;document.body.classList.add('playing');return {count:a.buildings.children.length,trees:a.trees.trees.length,start:a.start,cam:a.camera.position,stats:a.renderer.info.render,scene:a.scene.children.map(o=>[o.type,o.children.length])}}))
for (let place of ['h8','main-gate','golden-jubilee','library','main-building','lake','oat','sports-complex','market']){await page.evaluate(id=>{let a=window.__tg;a.places.goTo(id);a.frame.paint=0;for(let i=0;i<3;i++)a.tick(1/30)},place);await save(place);}
await browser.close()
