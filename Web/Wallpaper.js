// Draw the glass texture at Retina resolution, then share the same image with the lock screen.
function makeWallpaper() {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 960;
    const ctx = canvas.getContext('2d');
    let seed = 8392;
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
    const gradient = ctx.createLinearGradient(170, 0, 370, 1000);
    gradient.addColorStop(0, '#4b828c');
    gradient.addColorStop(.22, '#80a6ad');
    gradient.addColorStop(.5, '#95acb1');
    gradient.addColorStop(.72, '#87969a');
    gradient.addColorStop(1, '#46565c');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 640, 960);

    // The thick edges of large drops refract a darker band of the sky.
    const occupied = [];
    function drop(x, y, r) {
        const squeeze = .86 + random() * .27;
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
        depth.addColorStop(0,'#102e39ce');
        depth.addColorStop(.14,'#173743a0');
        depth.addColorStop(.4,'#17364236');
        depth.addColorStop(.75,'#ddeaea4c');
        depth.addColorStop(.91,'#f5ffffc0');
        depth.addColorStop(1,'#bfe2e477');
        ctx.fillStyle = depth;
        ctx.shadowColor = '#0a2027ae';
        ctx.shadowBlur = r*.25;
        ctx.shadowOffsetY = r*.16;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#06212d95';
        ctx.lineWidth = Math.max(.45,r*.052);
        ctx.stroke();
        ctx.clip();
        const rim = ctx.createRadialGradient(0,r*.11,r*.67,0,0,r*1.03);
        rim.addColorStop(0,'#00000000');
        rim.addColorStop(.7,'#0a2a3b20');
        rim.addColorStop(1,'#0a27359b');
        ctx.fillStyle = rim;
        ctx.fillRect(-r*1.5,-r*1.5,3*r,3*r);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(-.29*r,-.68*r,.29*r,.105*r,-.35,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#ffffff90';
        ctx.beginPath();
        ctx.arc(.18*r,-.77*r,.08*r,0,Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
    for (const [count, min, max] of [[12,18,34],[32,9,18],[108,4,10],[370,1.8,4.8],[1300,.5,1.6]]) {
        let added = 0;
        for (let i=0; i<count*8 && added<count; i++) {
            const x = random()*650-5, y = random()*970-5, radius = min+(max-min)*random()**2;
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
