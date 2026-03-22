/**
 * 生成暖色彩虹风格的迷宫 Tile 纹理
 * 使用纯 Node.js Buffer 写入 PNG 文件（无外部依赖）
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUTPUT_DIR = path.join(__dirname, '..', 'assets', 'resources', 'images', 'tiles');
const SIZE = 32; // 32x32 像素

// --- 简易 PNG 写入 ---
function createPNG(width, height, pixels) {
    // pixels: Uint8Array of RGBA, length = width * height * 4
    // 构造 PNG 文件
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

    // IHDR
    const ihdrData = Buffer.alloc(13);
    ihdrData.writeUInt32BE(width, 0);
    ihdrData.writeUInt32BE(height, 4);
    ihdrData[8] = 8;  // bit depth
    ihdrData[9] = 6;  // color type: RGBA
    ihdrData[10] = 0; // compression
    ihdrData[11] = 0; // filter
    ihdrData[12] = 0; // interlace
    const ihdr = makeChunk('IHDR', ihdrData);

    // IDAT - 每行添加 filter byte (0 = None)
    const rawData = Buffer.alloc(height * (1 + width * 4));
    for (let y = 0; y < height; y++) {
        rawData[y * (1 + width * 4)] = 0; // filter: None
        for (let x = 0; x < width; x++) {
            const srcIdx = (y * width + x) * 4;
            const dstIdx = y * (1 + width * 4) + 1 + x * 4;
            rawData[dstIdx] = pixels[srcIdx];
            rawData[dstIdx + 1] = pixels[srcIdx + 1];
            rawData[dstIdx + 2] = pixels[srcIdx + 2];
            rawData[dstIdx + 3] = pixels[srcIdx + 3];
        }
    }
    const compressed = zlib.deflateSync(rawData);
    const idat = makeChunk('IDAT', compressed);

    // IEND
    const iend = makeChunk('IEND', Buffer.alloc(0));

    return Buffer.concat([signature, ihdr, idat, iend]);
}

function makeChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcData = Buffer.concat([typeBuf, data]);
    const crc = crc32(crcData);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc >>> 0, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function crc32(buf) {
    let table = crc32.table;
    if (!table) {
        table = crc32.table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let j = 0; j < 8; j++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[i] = c;
        }
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
        crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

// --- 像素操作工具 ---
function setPixel(pixels, w, x, y, r, g, b, a = 255) {
    const idx = (y * w + x) * 4;
    pixels[idx] = r;
    pixels[idx + 1] = g;
    pixels[idx + 2] = b;
    pixels[idx + 3] = a;
}

function fillRect(pixels, w, x0, y0, x1, y1, r, g, b, a = 255) {
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            if (x >= 0 && x < w && y >= 0 && y < SIZE) {
                setPixel(pixels, w, x, y, r, g, b, a);
            }
        }
    }
}

// 简单的伪随机（种子固定，保证可复现）
let seed = 42;
function rand() {
    seed = (seed * 1664525 + 1013904223) & 0x7FFFFFFF;
    return seed / 0x7FFFFFFF;
}
function randInt(min, max) {
    return Math.floor(rand() * (max - min + 1)) + min;
}

// 混合颜色
function mix(c1, c2, t) {
    return [
        Math.round(c1[0] + (c2[0] - c1[0]) * t),
        Math.round(c1[1] + (c2[1] - c1[1]) * t),
        Math.round(c1[2] + (c2[2] - c1[2]) * t),
    ];
}

// --- Tile 生成器 ---

/**
 * wall.png - 暖棕色砖石墙壁纹理
 * 巧克力棕+暗砖纹路
 */
function genWall() {
    seed = 100;
    const px = new Uint8Array(SIZE * SIZE * 4);
    // 基底色：暖巧克力棕
    const base = [140, 100, 75];
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            const noise = randInt(-8, 8);
            setPixel(px, SIZE, x, y, base[0] + noise, base[1] + noise, base[2] + noise);
        }
    }
    // 砖缝（横线）
    const mortarColor = [110, 78, 55];
    for (const row of [0, 8, 16, 24]) {
        for (let x = 0; x < SIZE; x++) {
            setPixel(px, SIZE, x, row, mortarColor[0], mortarColor[1], mortarColor[2]);
        }
    }
    // 砖缝（竖线，交错排列）
    for (let section = 0; section < 4; section++) {
        const offset = section % 2 === 0 ? 0 : 8;
        for (const col of [offset, offset + 16]) {
            if (col < SIZE) {
                const yStart = section * 8;
                const yEnd = Math.min(yStart + 8, SIZE);
                for (let y = yStart; y < yEnd; y++) {
                    setPixel(px, SIZE, col, y, mortarColor[0], mortarColor[1], mortarColor[2]);
                }
            }
        }
    }
    // 砖面高光点缀
    for (let i = 0; i < 20; i++) {
        const hx = randInt(1, SIZE - 2);
        const hy = randInt(1, SIZE - 2);
        const bright = randInt(5, 15);
        setPixel(px, SIZE, hx, hy, base[0] + bright + 10, base[1] + bright + 5, base[2] + bright);
    }
    return px;
}

/**
 * wall_light.png - 亮暖棕墙壁（紧邻地板的墙）
 * 比 wall 更亮，带暖蜂蜜色调
 */
function genWallLight() {
    seed = 200;
    const px = new Uint8Array(SIZE * SIZE * 4);
    const base = [185, 150, 115];
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            const noise = randInt(-6, 6);
            setPixel(px, SIZE, x, y, base[0] + noise, base[1] + noise, base[2] + noise);
        }
    }
    // 砖缝
    const mortarColor = [155, 120, 88];
    for (const row of [0, 8, 16, 24]) {
        for (let x = 0; x < SIZE; x++) {
            setPixel(px, SIZE, x, row, mortarColor[0], mortarColor[1], mortarColor[2]);
        }
    }
    for (let section = 0; section < 4; section++) {
        const offset = section % 2 === 0 ? 0 : 8;
        for (const col of [offset, offset + 16]) {
            if (col < SIZE) {
                const yStart = section * 8;
                const yEnd = Math.min(yStart + 8, SIZE);
                for (let y = yStart; y < yEnd; y++) {
                    setPixel(px, SIZE, col, y, mortarColor[0], mortarColor[1], mortarColor[2]);
                }
            }
        }
    }
    // 温暖光泽
    for (let i = 0; i < 25; i++) {
        const hx = randInt(1, SIZE - 2);
        const hy = randInt(1, SIZE - 2);
        setPixel(px, SIZE, hx, hy, 210, 175, 140);
    }
    return px;
}

/**
 * wall_dark.png - 深色暗墙
 * 深巧克力棕
 */
function genWallDark() {
    seed = 300;
    const px = new Uint8Array(SIZE * SIZE * 4);
    const base = [100, 72, 52];
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            const noise = randInt(-6, 6);
            setPixel(px, SIZE, x, y, base[0] + noise, base[1] + noise, base[2] + noise);
        }
    }
    // 砖缝
    const mortarColor = [78, 55, 38];
    for (const row of [0, 8, 16, 24]) {
        for (let x = 0; x < SIZE; x++) {
            setPixel(px, SIZE, x, row, mortarColor[0], mortarColor[1], mortarColor[2]);
        }
    }
    for (let section = 0; section < 4; section++) {
        const offset = section % 2 === 0 ? 0 : 8;
        for (const col of [offset, offset + 16]) {
            if (col < SIZE) {
                const yStart = section * 8;
                const yEnd = Math.min(yStart + 8, SIZE);
                for (let y = yStart; y < yEnd; y++) {
                    setPixel(px, SIZE, col, y, mortarColor[0], mortarColor[1], mortarColor[2]);
                }
            }
        }
    }
    return px;
}

/**
 * floor.png - 暖奶油色地板
 * 柔和的石板纹理，带微妙的暖色调变化
 */
function genFloor() {
    seed = 400;
    const px = new Uint8Array(SIZE * SIZE * 4);
    // 暖奶油色底色（更偏黄暖色）
    const base = [252, 242, 218];
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            const noise = randInt(-5, 5);
            setPixel(px, SIZE, x, y, base[0] + noise, base[1] + noise, base[2] + noise);
        }
    }
    // 淡灰色石板缝隙（田字格）
    const groutColor = [228, 218, 200];
    for (let x = 0; x < SIZE; x++) {
        setPixel(px, SIZE, x, 0, groutColor[0], groutColor[1], groutColor[2]);
        setPixel(px, SIZE, x, SIZE / 2, groutColor[0], groutColor[1], groutColor[2]);
    }
    for (let y = 0; y < SIZE; y++) {
        setPixel(px, SIZE, 0, y, groutColor[0], groutColor[1], groutColor[2]);
        setPixel(px, SIZE, SIZE / 2, y, groutColor[0], groutColor[1], groutColor[2]);
    }
    // 微妙的暖光斑
    for (let i = 0; i < 15; i++) {
        const hx = randInt(2, SIZE - 3);
        const hy = randInt(2, SIZE - 3);
        setPixel(px, SIZE, hx, hy, 255, 245, 230);
    }
    return px;
}

/**
 * floor_visited.png - 已访问地板
 * 略暗的暖米色
 */
function genFloorVisited() {
    seed = 500;
    const px = new Uint8Array(SIZE * SIZE * 4);
    const base = [225, 215, 195];
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            const noise = randInt(-4, 4);
            setPixel(px, SIZE, x, y, base[0] + noise, base[1] + noise, base[2] + noise);
        }
    }
    // 石板缝隙
    const groutColor = [210, 198, 178];
    for (let x = 0; x < SIZE; x++) {
        setPixel(px, SIZE, x, 0, groutColor[0], groutColor[1], groutColor[2]);
        setPixel(px, SIZE, x, SIZE / 2, groutColor[0], groutColor[1], groutColor[2]);
    }
    for (let y = 0; y < SIZE; y++) {
        setPixel(px, SIZE, 0, y, groutColor[0], groutColor[1], groutColor[2]);
        setPixel(px, SIZE, SIZE / 2, y, groutColor[0], groutColor[1], groutColor[2]);
    }
    return px;
}

/**
 * fog.png - 迷雾纹理
 * 深暖棕色带迷雾效果
 */
function genFog() {
    seed = 600;
    const px = new Uint8Array(SIZE * SIZE * 4);
    const base = [85, 65, 50];
    const fogLight = [110, 85, 68];
    for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
            // 简单的 perlin-like 扰动
            const wave = Math.sin(x * 0.4) * Math.cos(y * 0.3) * 0.5 + 0.5;
            const c = mix(base, fogLight, wave * 0.4);
            const noise = randInt(-4, 4);
            setPixel(px, SIZE, x, y, c[0] + noise, c[1] + noise, c[2] + noise);
        }
    }
    // 几个更亮的雾气光点
    for (let i = 0; i < 8; i++) {
        const cx = randInt(4, SIZE - 5);
        const cy = randInt(4, SIZE - 5);
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 2.5) {
                    const fade = 1 - dist / 2.5;
                    const px2 = cx + dx, py2 = cy + dy;
                    if (px2 >= 0 && px2 < SIZE && py2 >= 0 && py2 < SIZE) {
                        const idx = (py2 * SIZE + px2) * 4;
                        const bright = Math.round(fade * 15);
                        px[idx] = Math.min(255, px[idx] + bright);
                        px[idx + 1] = Math.min(255, px[idx + 1] + bright);
                        px[idx + 2] = Math.min(255, px[idx + 2] + bright);
                    }
                }
            }
        }
    }
    return px;
}

/**
 * stairs.png - 楼梯纹理
 * 暖金紫渐变色阶梯
 */
function genStairs() {
    seed = 700;
    const px = new Uint8Array(SIZE * SIZE * 4);
    // 暖金色到浅紫色渐变
    const topColor = [255, 210, 120];    // 暖金
    const botColor = [200, 150, 255];    // 淡紫
    const stepCount = 5;
    const stepH = Math.floor(SIZE / stepCount);

    for (let step = 0; step < stepCount; step++) {
        const t = step / (stepCount - 1);
        const baseColor = mix(topColor, botColor, t);
        const yStart = step * stepH;
        const yEnd = step === stepCount - 1 ? SIZE : (step + 1) * stepH;
        // 阶梯宽度（越下越宽，模拟透视）
        const margin = Math.round((stepCount - 1 - step) * 1.5);

        for (let y = yStart; y < yEnd; y++) {
            for (let x = margin; x < SIZE - margin; x++) {
                const noise = randInt(-4, 4);
                setPixel(px, SIZE, x, y,
                    Math.min(255, baseColor[0] + noise),
                    Math.min(255, baseColor[1] + noise),
                    Math.min(255, baseColor[2] + noise)
                );
            }
            // 边缘暗影
            if (margin > 0) {
                for (let x = 0; x < margin; x++) {
                    setPixel(px, SIZE, x, y, 60, 45, 35);
                }
                for (let x = SIZE - margin; x < SIZE; x++) {
                    setPixel(px, SIZE, x, y, 60, 45, 35);
                }
            }
        }
        // 阶梯上沿高光线
        if (yStart < SIZE) {
            for (let x = margin; x < SIZE - margin; x++) {
                const hl = mix(baseColor, [255, 255, 255], 0.35);
                setPixel(px, SIZE, x, yStart, hl[0], hl[1], hl[2]);
            }
        }
        // 阶梯下沿阴影线
        const shadowY = yEnd - 1;
        if (shadowY >= 0 && shadowY < SIZE) {
            for (let x = margin; x < SIZE - margin; x++) {
                const sh = mix(baseColor, [0, 0, 0], 0.2);
                setPixel(px, SIZE, x, shadowY, sh[0], sh[1], sh[2]);
            }
        }
    }
    return px;
}

// --- 生成并保存 ---
const tiles = {
    'wall': genWall,
    'wall_light': genWallLight,
    'wall_dark': genWallDark,
    'floor': genFloor,
    'floor_visited': genFloorVisited,
    'fog': genFog,
    'stairs': genStairs,
};

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

for (const [name, genFn] of Object.entries(tiles)) {
    const pixels = genFn();
    const png = createPNG(SIZE, SIZE, pixels);
    const outPath = path.join(OUTPUT_DIR, `${name}.png`);
    fs.writeFileSync(outPath, png);
    console.log(`✅ Generated: ${name}.png (${png.length} bytes)`);
}

console.log('\n🌈 All warm rainbow tiles generated!');
