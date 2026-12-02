import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveTypography, validTypography, fontSettings, paletteContrast} from '../lib/design.js';
import {newBlock,validBlocks,completeBlock} from '../lib/editorial.js';
const pages=JSON.parse(readFileSync(new URL('../content/native-pages.json',import.meta.url),'utf8'));
const plain=n=>typeof n==='string'?n:(n.children??[]).map(plain).join('');
const copy=route=>pages[route].content.flatMap(s=>(s.rows??[]).flat(2)).filter(m=>m.children).map(m=>m.children.map(plain).join('')).join(' ');
test('role sizing preserves defaults and validates the editor range',()=>{
 assert.equal(resolveTypography('h1').sizeScale,1);
 assert.equal(resolveTypography('h1',{}, {h1:{sizeScale:1.15}}).sizeScale,1.15);
 assert.ok(validTypography({}, {h1:{sizeScale:1.15}}));
 assert.ok(!validTypography({}, {h1:{sizeScale:5}}));
 assert.ok(fontSettings({}, {h1:{sizeScale:1.15}}).css.includes('--festival-size-h1:1.15;'));
});
test('hidden custom sections retain draft content without requiring completion',()=>{
 const block={...newBlock('text'),hidden:true};
 assert.ok(validBlocks({'/':[block]},['/']));
 assert.ok(completeBlock(block));
 assert.ok(!validBlocks({'/':[{...block,hidden:'yes'}]},['/']));
 assert.ok(!completeBlock({...block,hidden:false}));
});
test('English source pages use translated public copy and retain paired native modules',()=>{
 for(const route of ['/om-festivalen/','/pressekit/','/kontakt-og-information/','/bliv-aktoer/','/bliv-en-del-af-festivalen/','/bliv-frivillig/fotograf-team/','/bliv-frivillig/pr-kommunikation/','/bliv-frivillig/teknikservice/']){
  assert.ok(pages['/en'+route]);
  const text=copy('/en'+route);
  assert.ok(!/\b(vi søger|vi glæder|festivalens indhold|bliv fotograf|deltagelse|du skal|alle billeder er|kulturfestival på)\b/i.test(text),route);
 }
 assert.match(copy('/en/bliv-aktoer/'),/Submit your event idea/);
 assert.match(copy('/bliv-aktoer/'),/Tilmeld din idé/);
 for(const route of ['/bliv-aktoer/','/en/bliv-aktoer/'])assert.ok(pages[route].content.flatMap(s=>(s.rows??[]).flat(2)).some(m=>m.type==='registration'));
});

test('font decisions use local stylesheets and contrast uses the saved palette', () => {
 assert.deepEqual(fontSettings({body:'Inter'}).hrefs, ['/festival-fonts/fjalla-one/index.css', '/festival-fonts/inter/index.css']);
 assert.equal(paletteContrast('#222453','#222453'),1);
 assert.ok(paletteContrast('#fff642','#222453') > 4.5);
 assert.equal(paletteContrast('', '#222453'),null);
});

test('Danish and English pages use matching section design keys', () => {
 for (const [route, page] of Object.entries(pages)) {
   if (route.startsWith('/en/')) continue;
   assert.deepEqual(pages['/en' + route].sections.map(section => section.id),
     page.sections.map(section => section.id), route);
 }
});
