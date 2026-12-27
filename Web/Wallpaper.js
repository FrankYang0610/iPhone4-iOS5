// Procedural Retina (640x960) iOS 5 built-in wallpaper suite, lazy-cached per slot.
function makeWallpaper() {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    let seed = 8392;
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
    const gradient = ctx.createLinearGradient(290, 0, 340, 960);
    gradient.addColorStop(0, '#3b8990');
    gradient.addColorStop(.09, '#84bec1');
    gradient.addColorStop(.19, '#b3c4c8');
    gradient.addColorStop(.3, '#cdcbce');
    gradient.addColorStop(.51, '#bebfc3');
    gradient.addColorStop(.67, '#9a999e');
    gradient.addColorStop(.8, '#716f77');
    gradient.addColorStop(1, '#414349');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 640, 960);

    const occupied = [];
    function drop(x, y, r) {
        const squeeze = .77 + random() * .42;
        const rot = random() * 1.6 - .8;
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(rot);
        ctx.scale(squeeze, 1);
        ctx.beginPath();
        ctx.moveTo(0,-r);
        ctx.bezierCurveTo(.68*r,-r,1.07*r,-.51*r,r,0);
        ctx.bezierCurveTo(.96*r,.64*r,.63*r,r,0,r);
        ctx.bezierCurveTo(-.63*r,r,-1.07*r,.68*r,-r,-.03*r);
        ctx.bezierCurveTo(-.94*r,-.62*r,-.6*r,-r,0,-r);
        ctx.closePath();
        ctx.rotate(-rot);
        const depth = ctx.createLinearGradient(0,-r,0,r);
        depth.addColorStop(0,'#08080dee');
        depth.addColorStop(.12,'#19212848');
        depth.addColorStop(.4,'#18273808');
        depth.addColorStop(.76,'#cbd6e12a');
        depth.addColorStop(.96,'#fbffff97');
        depth.addColorStop(1,'#f5ffffa3');
        ctx.fillStyle = depth;
        ctx.shadowColor = '#0a2027ae';
        ctx.shadowBlur = r*.1;
        ctx.shadowOffsetY = -r*.06;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#090b10a8';
        ctx.lineWidth = Math.max(.45,r*.072);
        ctx.stroke();
        ctx.clip();
        const rim = ctx.createRadialGradient(0,r*.055,r*.65,0,0,r*1.04);
        rim.addColorStop(0,'#00000000');
        rim.addColorStop(.52,'#0e111930');
        rim.addColorStop(.94,'#080810dc');
        ctx.fillStyle = rim;
        ctx.fillRect(-r*1.5,-r*1.5,3*r,3*r);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(.36*r,.7*r,.2*r,.105*r,-.5,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#ffffff90';
        ctx.beginPath();
        ctx.arc(.68*r,-.44*r,.1*r,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
    for (const [x,y,r] of [[5,118,24],[112,57,16],[433,51,24],[634,49,30],[493,144,17],
                            [170,171,12],[277,279,21],[384,371,20],[539,432,15],[95,425,17]]) {
        occupied.push([x,y,r]);
        drop(x,y,r);
    }
    for (const [count, min, max] of [[19,9,16],[92,4,9],[265,2,5],[550,.9,2.7]]) {
        let added = 0;
        for (let i=0; i<count*8 && added<count; i++) {
            const x = random()*650-5, y = random()**1.45*970-5, radius = (min+(max-min)*random())*(1-y/1800);
            if (occupied.some(([a,b,r]) => (x-a)**2+(y-b)**2 < (r+radius+1)**2)) continue;
            if (radius>1.8) occupied.push([x,y,radius]);
            drop(x,y,radius);
            added++;
        }
    }
    const image = ctx.getImageData(0,0,640,960);
    for (let i=0; i<image.data.length; i+=4) {
        const noise = 8 * (random() - .5);
        for (let j=0;j<3;j++) image.data[i+j] += noise;
    }
    ctx.putImageData(image,0,0);
    return canvas.toDataURL();
}

(() => {
    'use strict';
    const cache = new Map();
    const thumbCache = new Map();

    function rng(seed) {
        let s = seed >>> 0;
        return () => ((s = Math.imul(1664525, s) + 1013904223 >>> 0) / 4294967296);
    }

    function renderCanvas(w, h, fn) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.scale(w / 320, h / 480);
        fn(ctx);
        return 'url(' + c.toDataURL('image/jpeg', 0.88) + ')';
    }

    const SPECS = [
        { name: 'Water Droplets', builtIn: true },
        {
            name: 'Earth', draw(c) {
                const r = rng(101);
                c.fillStyle = '#02040a'; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 160; i++) {
                    c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.75})`;
                    c.fillRect(r() * 320, r() * 320, r() > 0.85 ? 1.6 : 1, r() > 0.85 ? 1.6 : 1);
                }
                const glow = c.createRadialGradient(160, 420, 150, 160, 420, 260);
                glow.addColorStop(0, '#6bc8ff'); glow.addColorStop(0.45, '#196ad688'); glow.addColorStop(1, 'transparent');
                c.fillStyle = glow; c.fillRect(0, 120, 320, 360);
                c.save(); c.beginPath(); c.arc(160, 445, 225, 0, Math.PI * 2); c.clip();
                const sea = c.createRadialGradient(130, 270, 20, 160, 430, 240);
                sea.addColorStop(0, '#4caeff'); sea.addColorStop(0.45, '#1158b8'); sea.addColorStop(1, '#041438');
                c.fillStyle = sea; c.fillRect(0, 200, 320, 280);
                c.fillStyle = '#3a7c4e';
                c.beginPath(); c.ellipse(115, 305, 65, 42, -0.3, 0, Math.PI * 2); c.fill();
                c.fillStyle = '#8a7a52';
                c.beginPath(); c.ellipse(195, 330, 58, 35, 0.25, 0, Math.PI * 2); c.fill();
                for (let i = 0; i < 45; i++) {
                    c.fillStyle = `rgba(255,255,255,${0.12 + r() * 0.34})`;
                    c.beginPath(); c.ellipse(r() * 320, 225 + r() * 190, 18 + r() * 48, 4 + r() * 11, (r() - 0.5) * 0.6, 0, Math.PI * 2); c.fill();
                }
                c.restore();
            }
        },
        {
            name: 'Blue Ripples', draw(c) {
                const g = c.createLinearGradient(0, 0, 0, 480);
                g.addColorStop(0, '#0c3b6e'); g.addColorStop(0.5, '#1e78b8'); g.addColorStop(1, '#072445');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                for (let i = 1; i <= 14; i++) {
                    const rad = i * 24;
                    c.strokeStyle = i % 2 ? 'rgba(195,240,255,0.28)' : 'rgba(6,30,60,0.34)';
                    c.lineWidth = i % 2 ? 4 : 6;
                    c.beginPath(); c.ellipse(160, 250, rad, rad * 0.72, 0, 0, Math.PI * 2); c.stroke();
                }
                const hi = c.createRadialGradient(160, 250, 2, 160, 250, 90);
                hi.addColorStop(0, '#ffffffcc'); hi.addColorStop(0.25, '#8ce0ff55'); hi.addColorStop(1, 'transparent');
                c.fillStyle = hi; c.fillRect(0, 140, 320, 220);
            }
        },
        {
            name: 'Night Rain', draw(c) {
                const r = rng(202);
                const g = c.createLinearGradient(0, 0, 0, 480);
                g.addColorStop(0, '#0f2342'); g.addColorStop(0.55, '#1e3c68'); g.addColorStop(1, '#081224');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 120; i++) {
                    const x = r() * 320, y = r() * 480, rad = 2 + r() * 11;
                    const dg = c.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 0.5, x, y, rad);
                    dg.addColorStop(0, '#ffffffaa'); dg.addColorStop(0.35, '#8ac6ff44'); dg.addColorStop(1, '#050c1a99');
                    c.fillStyle = dg; c.beginPath(); c.ellipse(x, y, rad * 0.85, rad * 1.1, 0, 0, Math.PI * 2); c.fill();
                }
            }
        },
        {
            name: 'Classic Blue', draw(c) {
                const g = c.createRadialGradient(64, 480, 10, 140, 280, 480);
                g.addColorStop(0, '#8dd2f7'); g.addColorStop(0.48, '#1461b8'); g.addColorStop(1, '#001a48');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
            }
        },
        {
            name: 'Aqua Wave', draw(c) {
                const g = c.createLinearGradient(0, 0, 320, 480);
                g.addColorStop(0, '#072a5e'); g.addColorStop(0.45, '#1986d1'); g.addColorStop(1, '#6fe3e8');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 6; i++) {
                    c.fillStyle = `rgba(255,255,255,${0.07 + i * 0.025})`;
                    c.beginPath(); c.moveTo(0, 110 + i * 52);
                    c.bezierCurveTo(100, 50 + i * 48, 220, 190 + i * 40, 320, 120 + i * 50);
                    c.lineTo(320, 480); c.lineTo(0, 480); c.fill();
                }
            }
        },
        {
            name: 'Deep Ocean', draw(c) {
                const r = rng(303);
                const g = c.createLinearGradient(0, 0, 0, 480);
                g.addColorStop(0, '#4be3e0'); g.addColorStop(0.28, '#1285b5'); g.addColorStop(0.75, '#073668'); g.addColorStop(1, '#021229');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 9; i++) {
                    c.fillStyle = 'rgba(180,250,255,0.08)';
                    c.beginPath(); c.moveTo(110 + i * 14, 0); c.lineTo(30 + i * 36, 480); c.lineTo(65 + i * 36, 480); c.closePath(); c.fill();
                }
                for (let i = 0; i < 40; i++) {
                    c.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.35})`;
                    c.beginPath(); c.arc(r() * 320, r() * 440, 1 + r() * 3.5, 0, Math.PI * 2); c.fill();
                }
            }
        },
        {
            name: 'Tropical Beach', draw(c) {
                const sky = c.createLinearGradient(0, 0, 0, 210);
                sky.addColorStop(0, '#1e82d8'); sky.addColorStop(1, '#b7ebfa');
                c.fillStyle = sky; c.fillRect(0, 0, 320, 210);
                const sea = c.createLinearGradient(0, 210, 0, 330);
                sea.addColorStop(0, '#0a6ea8'); sea.addColorStop(0.6, '#1db5c4'); sea.addColorStop(1, '#8ee8e6');
                c.fillStyle = sea; c.fillRect(0, 210, 320, 125);
                const sand = c.createLinearGradient(0, 325, 0, 480);
                sand.addColorStop(0, '#f3e1b8'); sand.addColorStop(1, '#c8a772');
                c.fillStyle = sand; c.fillRect(0, 325, 320, 155);
                c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 6;
                c.beginPath(); c.moveTo(0, 332); c.bezierCurveTo(95, 316, 215, 344, 320, 326); c.stroke();
            }
        },
        {
            name: 'Grass & Dew', draw(c) {
                const r = rng(404);
                const g = c.createLinearGradient(0, 0, 0, 480);
                g.addColorStop(0, '#78c938'); g.addColorStop(0.5, '#3b8c1d'); g.addColorStop(1, '#143b0b');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 85; i++) {
                    const x = r() * 360 - 20;
                    c.strokeStyle = `hsl(${95 + r() * 28},${55 + r() * 30}%,${22 + r() * 36}%)`;
                    c.lineWidth = 2 + r() * 5;
                    c.beginPath(); c.moveTo(x, 490); c.quadraticCurveTo(x + (r() - 0.5) * 90, 240, x + (r() - 0.5) * 140, -10); c.stroke();
                }
                for (let i = 0; i < 36; i++) {
                    const x = r() * 320, y = r() * 460, rad = 2 + r() * 6;
                    c.fillStyle = 'rgba(255,255,255,0.68)'; c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
                }
            }
        },
        {
            name: 'Emerald Leaf', draw(c) {
                const g = c.createLinearGradient(0, 0, 320, 480);
                g.addColorStop(0, '#5ac952'); g.addColorStop(0.5, '#1f7a2d'); g.addColorStop(1, '#093014');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                c.strokeStyle = 'rgba(195,255,170,0.45)'; c.lineWidth = 4;
                c.beginPath(); c.moveTo(30, 480); c.quadraticCurveTo(160, 240, 290, 0); c.stroke();
                c.lineWidth = 1.6;
                for (let i = 0; i < 18; i++) {
                    const t = i / 17, cx = 30 + t * 260, cy = 480 - t * 480;
                    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - 120, cy - 55); c.moveTo(cx, cy); c.lineTo(cx + 120, cy + 35); c.stroke();
                }
            }
        },
        {
            name: 'Pink Lotus', draw(c) {
                const bg = c.createRadialGradient(160, 230, 20, 160, 240, 310);
                bg.addColorStop(0, '#305445'); bg.addColorStop(1, '#091815');
                c.fillStyle = bg; c.fillRect(0, 0, 320, 480);
                for (let layer = 0; layer < 3; layer++) {
                    const n = 10 - layer * 2, len = 115 - layer * 26, wid = 36 - layer * 7;
                    for (let i = 0; i < n; i++) {
                        c.save(); c.translate(160, 238); c.rotate((i / n) * Math.PI * 2 + layer * 0.35);
                        const pg = c.createLinearGradient(0, 0, 0, -len);
                        pg.addColorStop(0, '#fff5f8'); pg.addColorStop(0.55, '#f29bc0'); pg.addColorStop(1, '#c43e7c');
                        c.fillStyle = pg; c.beginPath(); c.ellipse(0, -len * 0.55, wid * 0.55, len * 0.52, 0, 0, Math.PI * 2); c.fill();
                        c.restore();
                    }
                }
                const core = c.createRadialGradient(160, 238, 2, 160, 238, 24);
                core.addColorStop(0, '#fff499'); core.addColorStop(1, '#e69b19');
                c.fillStyle = core; c.beginPath(); c.arc(160, 238, 24, 0, Math.PI * 2); c.fill();
            }
        },
        {
            name: 'Golden Dahlia', draw(c) {
                c.fillStyle = '#3b1505'; c.fillRect(0, 0, 320, 480);
                for (let ring = 4; ring >= 1; ring--) {
                    const count = ring * 6, rad = ring * 38;
                    for (let i = 0; i < count; i++) {
                        c.save(); c.translate(160, 240); c.rotate((i / count) * Math.PI * 2 + ring * 0.2);
                        const pg = c.createLinearGradient(0, 0, 0, -rad);
                        pg.addColorStop(0, '#ffdc61'); pg.addColorStop(0.6, '#eb7b15'); pg.addColorStop(1, '#9e2806');
                        c.fillStyle = pg; c.beginPath(); c.ellipse(0, -rad * 0.6, 18, rad * 0.45, 0, 0, Math.PI * 2); c.fill();
                        c.restore();
                    }
                }
            }
        },
        {
            name: 'Purple Orchid', draw(c) {
                const bg = c.createRadialGradient(160, 220, 20, 160, 240, 300);
                bg.addColorStop(0, '#9c4cc9'); bg.addColorStop(0.5, '#4c1873'); bg.addColorStop(1, '#140524');
                c.fillStyle = bg; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 6; i++) {
                    c.save(); c.translate(160, 230); c.rotate((i / 6) * Math.PI * 2 + 0.3);
                    const pg = c.createLinearGradient(0, 0, 0, -135);
                    pg.addColorStop(0, '#ffe8ff'); pg.addColorStop(0.45, '#d678f0'); pg.addColorStop(1, '#6e1b99');
                    c.fillStyle = pg; c.beginPath(); c.ellipse(0, -70, 42, 68, 0, 0, Math.PI * 2); c.fill();
                    c.restore();
                }
                c.fillStyle = '#ffda66'; c.beginPath(); c.arc(160, 230, 18, 0, Math.PI * 2); c.fill();
            }
        },
        {
            name: 'Sunset Horizon', draw(c) {
                const g = c.createLinearGradient(0, 0, 0, 480);
                g.addColorStop(0, '#1f2354'); g.addColorStop(0.32, '#7d396e'); g.addColorStop(0.58, '#e36f52');
                g.addColorStop(0.74, '#ffca6e'); g.addColorStop(0.76, '#5c334a'); g.addColorStop(1, '#181426');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                const sun = c.createRadialGradient(160, 352, 4, 160, 352, 70);
                sun.addColorStop(0, '#fffde0'); sun.addColorStop(0.3, '#ffd275aa'); sun.addColorStop(1, 'transparent');
                c.fillStyle = sun; c.fillRect(60, 260, 200, 140);
            }
        },
        {
            name: 'Sand Dunes', draw(c) {
                const sky = c.createLinearGradient(0, 0, 0, 220);
                sky.addColorStop(0, '#4f8ed1'); sky.addColorStop(1, '#ebd3a7');
                c.fillStyle = sky; c.fillRect(0, 0, 320, 220);
                const dunes = [['#e3b46f', 210, 165], ['#c78d48', 290, 245], ['#9c6328', 375, 330]];
                for (const [col, y1, y2] of dunes) {
                    c.fillStyle = col; c.beginPath(); c.moveTo(0, y1);
                    c.bezierCurveTo(100, y2 - 40, 210, y1 + 40, 320, y2);
                    c.lineTo(320, 480); c.lineTo(0, 480); c.fill();
                }
            }
        },
        {
            name: 'River Pebbles', draw(c) {
                const r = rng(505);
                c.fillStyle = '#262320'; c.fillRect(0, 0, 320, 480);
                const tones = ['#948d84', '#6d6964', '#b8afa4', '#4e4c49', '#7d7569', '#cfc7bc'];
                for (let i = 0; i < 62; i++) {
                    const x = r() * 320, y = r() * 480, rx = 18 + r() * 34, ry = 14 + r() * 26;
                    c.save(); c.translate(x, y); c.rotate(r() * Math.PI);
                    const base = tones[Math.floor(r() * tones.length)];
                    const sg = c.createRadialGradient(-rx * 0.3, -ry * 0.3, 2, 0, 0, rx);
                    sg.addColorStop(0, '#ffffff55'); sg.addColorStop(0.2, base); sg.addColorStop(1, '#1d1b18');
                    c.fillStyle = sg; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
                    c.restore();
                }
            }
        },
        {
            name: 'Cedar Wood', draw(c) {
                const r = rng(606);
                const g = c.createLinearGradient(0, 0, 320, 0);
                g.addColorStop(0, '#6e3d1e'); g.addColorStop(0.3, '#8f5229'); g.addColorStop(0.65, '#5e3115'); g.addColorStop(1, '#7e4622');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 140; i++) {
                    c.strokeStyle = r() > 0.5 ? 'rgba(30,12,2,0.22)' : 'rgba(255,210,160,0.09)';
                    c.lineWidth = 1 + r() * 2.5;
                    const x = r() * 320;
                    c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + (r() - 0.5) * 14, 160, x + (r() - 0.5) * 14, 320, x, 480); c.stroke();
                }
            }
        },
        {
            name: 'Starry Night', draw(c) {
                const r = rng(707);
                const g = c.createLinearGradient(0, 0, 320, 480);
                g.addColorStop(0, '#040818'); g.addColorStop(0.5, '#11224a'); g.addColorStop(1, '#050914');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                const band = c.createLinearGradient(0, 480, 320, 0);
                band.addColorStop(0, 'transparent'); band.addColorStop(0.5, '#6699e638'); band.addColorStop(1, 'transparent');
                c.fillStyle = band; c.fillRect(0, 0, 320, 480);
                for (let i = 0; i < 240; i++) {
                    c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.75})`;
                    const sz = r() > 0.92 ? 2.1 : 1.1;
                    c.beginPath(); c.arc(r() * 320, r() * 480, sz * 0.6, 0, Math.PI * 2); c.fill();
                }
            }
        },
        {
            name: 'Golden Bokeh', draw(c) {
                const r = rng(808);
                const g = c.createLinearGradient(0, 0, 320, 480);
                g.addColorStop(0, '#142a40'); g.addColorStop(0.5, '#2b475e'); g.addColorStop(1, '#0d1a26');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
                const cols = ['#ffd275', '#8ce3ff', '#ff9d7a', '#fff4b8', '#68b8ff'];
                for (let i = 0; i < 42; i++) {
                    const x = r() * 320, y = r() * 480, rad = 14 + r() * 44;
                    c.globalAlpha = 0.08 + r() * 0.24;
                    c.fillStyle = cols[Math.floor(r() * cols.length)];
                    c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
                }
                c.globalAlpha = 1;
            }
        },
        {
            name: 'Black', draw(c) {
                const g = c.createLinearGradient(0, 0, 0, 480);
                g.addColorStop(0, '#1c1d20'); g.addColorStop(1, '#000');
                c.fillStyle = g; c.fillRect(0, 0, 320, 480);
            }
        }
    ];

    let primaryUrl = '';
    function setPrimary(url) { primaryUrl = url; cache.set(0, url); thumbCache.set(0, url); }
    function get(index) {
        const i = Math.max(0, Math.min(SPECS.length - 1, Number(index) || 0));
        if (i === 0) return primaryUrl;
        if (!cache.has(i)) cache.set(i, renderCanvas(640, 960, SPECS[i].draw));
        return cache.get(i);
    }
    function thumb(index) {
        const i = Math.max(0, Math.min(SPECS.length - 1, Number(index) || 0));
        if (i === 0) return primaryUrl;
        if (!thumbCache.has(i)) thumbCache.set(i, renderCanvas(148, 222, SPECS[i].draw));
        return thumbCache.get(i);
    }

    window.Wallpapers = {
        count: SPECS.length,
        names: SPECS.map(s => s.name),
        setPrimary,
        get,
        thumb
    };
})();
