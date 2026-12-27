// Draw the glass texture at Retina resolution, then share the same image with the lock screen.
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

    // The thick edges of large drops refract a darker band of the sky.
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
