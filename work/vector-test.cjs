// Tiny MVT fixture with a building, courtyard, street and rail bridge.
const assert=require('node:assert/strict'),fs=require('node:fs');
const location={search:'?lat=0&lon=0'},document={getElementById:()=>({getContext(){}})};
const code=fs.readFileSync('work/check3.js','utf8');
const uint=n=>n<128?[n]:[128+n%128,...uint(Math.floor(n/128))];
const field=(id,data)=>[id*8+2,...uint(data.length),...data];
const str=(id,s)=>field(id,Buffer.from(s));
const record=(type,tags,geometry)=>field(2,[...field(2,tags),24,type,...field(4,geometry.flatMap(uint))]);
const fixture=Uint8Array.from([
 ...field(3,[...str(1,'water'),...str(3,'class'),...str(3,'intermittent'),
   ...field(4,str(1,'ocean')),...field(4,[40,1]),
   ...record(3,[0,0],[9,440,0,26,400,0,0,400,399,0,15,9,100,199,26,0,100,100,0,0,99,15]),
   ...record(3,[0,0,1,1],[9,0,600,26,80,0,0,80,79,0,15])]),
 ...field(3,[...str(1,'waterway'),...str(3,'class'),...str(3,'brunnel'),
   ...field(4,str(1,'river')),...field(4,str(1,'tunnel')),
   ...record(2,[0,0],[9,300,180,10,0,320]),
   ...record(2,[0,0,1,1],[9,400,180,10,0,320])]),
 ...field(3,[...str(1,'housenumber'),...str(3,'housenumber'),...field(4,str(1,'24B')),
   ...record(1,[0,0],[9,60,60]),...record(1,[0,0],[9,118,118])]),
 ...field(3,[...str(1,'building'),...str(3,'render_height'),...field(4,[40,24]),
   ...record(3,[0,0],[9,40,40,26,160,0,0,160,159,0,15,9,40,119,26,0,80,80,0,0,79,15])]),
 ...field(3,[...str(1,'transportation'),...str(3,'class'),...str(3,'brunnel'),
   ...['minor','rail','bridge','tunnel'].flatMap(s=>field(4,str(1,s))),
   ...record(2,[0,0],[9,0,280,10,400,0]),
   ...record(2,[0,1,1,2],[9,0,360,18,200,0,200,0]),
   ...record(2,[0,0,1,3],[9,0,420,10,400,0])])
]);
eval(code.split('function schedule(')[0]+code.slice(code.indexOf('const hexRow='),code.indexOf('function load()'))+`
 const points=[],records=vectorItems(fixture,8192,8192,16384,points);
 assert.equal(points.length,2);
 assert.equal(records.length,5);
 features(records,points);
 assert.equal(mappedAt(145,35).ocean,true);
 assert.equal(soil(145,40),0);
 assert.equal(mappedAt(175,72),undefined); // island
 assert.equal(mappedAt(12,190),undefined); // intermittent
 assert.equal(mappedAt(119,70),undefined); // tunnel
 assert.equal(mappedAt(90,70).tags.waterway,'river');
 assert(osm.at(90,123).wet);
 assert(deckTop(osm.decks.get(123*16384+90))>soil(90,123));
 dem=(x,z)=>x*.4+z*.1;
 refitStructures();
 const river=mappedAt(90,70);
 assert.equal(waterLevel(river,78,70),waterLevel(river,102,70));
 assert(waterLevel(river,90,130)>waterLevel(river,90,70));
 const remote=vectorItems(fixture,8192,8192,16384,[],area,true);
 assert.equal(remote.length,2);
 area.water=waterMask(remote,area);
 assert.equal(landscapeHeight(145,35),0);
 assert(landscapeHeight(175,72)>0);
 console.log('Sea level, islands, river under bridge, dry washes, tunnels and horizon water passed');
 assert.equal(osm.labels.length,1);
 assert.equal(osm.labels[0].text,'24B');
 assert.deepEqual(addressLabels(records,points,osm.at),osm.labels,'Repeat rasterization lost an address');
 assert.equal(osm.labels[0].f,mappedAt(18,18));
 const basis=[1,0,0,0,1,0,0,0,-1];
 assert.deepEqual(projectRoof(basis,0,0,-40,800,600),[400,300,40]);
 assert.equal(projectRoof(basis,0,0,40,800,600),undefined);
 assert(projectRoof(basis,0,10,-40,800,600)[1]<300);
 assert(!roofVisible(18,0,0,0,0,60));
 assert(roofVisible(18,1000,0,0,0,60));
 console.log('House numbers, courtyard exclusion, roof projection and occlusion passed');
 assert.equal(mappedAt(18,18).height,24);
 assert.equal(mappedAt(35,35),undefined);
 assert.equal(mappedAt(35,83).kind,'road');
 assert.equal(mappedAt(90,107).kind,'rail');
 assert.equal(mappedAt(90,107).bridge,true);
 assert(Number.isFinite(soil(90,123)));
 assert.equal(mappedAt(-5,83),undefined);
 assert.equal(mappedAt(35,125),undefined);
 assert.throws(()=>vectorItems(fixture.slice(0,-1),8192,8192,16384));
 console.log('Vector buildings, courtyards, streets, bridge segments, tile edges and tunnel exclusion passed')
`)
