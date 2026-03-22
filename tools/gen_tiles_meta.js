/**
 * 为 tiles 目录下的图片生成 sprite-frame 类型的 meta 文件
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const tilesDir = path.join(__dirname, '..', 'assets', 'resources', 'images', 'tiles');

function generateUUID() {
    return crypto.randomUUID();
}

const files = fs.readdirSync(tilesDir).filter(f => f.endsWith('.png') && !fs.existsSync(path.join(tilesDir, f + '.meta')));

for (const file of files) {
    const uuid = generateUUID();
    const displayName = file.replace('.png', '');
    const meta = {
        "ver": "1.0.27",
        "importer": "image",
        "imported": true,
        "uuid": uuid,
        "files": [".json", ".png"],
        "subMetas": {
            "6c48a": {
                "importer": "texture",
                "uuid": `${uuid}@6c48a`,
                "displayName": displayName,
                "id": "6c48a",
                "name": "texture",
                "userData": {
                    "wrapModeS": "repeat",
                    "wrapModeT": "repeat",
                    "minfilter": "linear",
                    "magfilter": "linear",
                    "mipfilter": "none",
                    "anisotropy": 0,
                    "isUuid": true,
                    "imageUuidOrDatabaseUri": uuid,
                    "visible": false
                },
                "ver": "1.0.22",
                "imported": true,
                "files": [".json"],
                "subMetas": {}
            },
            "f9941": {
                "importer": "sprite-frame",
                "uuid": `${uuid}@f9941`,
                "displayName": displayName,
                "id": "f9941",
                "name": "spriteFrame",
                "userData": {
                    "trimType": "auto",
                    "trimThreshold": 1,
                    "rotated": false,
                    "offsetX": 0, "offsetY": 0,
                    "trimX": 0, "trimY": 0,
                    "width": 0, "height": 0,
                    "rawWidth": 0, "rawHeight": 0,
                    "borderTop": 0, "borderBottom": 0,
                    "borderLeft": 0, "borderRight": 0,
                    "packable": true,
                    "pixelsToUnit": 100,
                    "pivotX": 0.5, "pivotY": 0.5,
                    "meshType": 0,
                    "vertices": {
                        "rawPosition": [-0.5,-0.5,0, 0.5,-0.5,0, -0.5,0.5,0, 0.5,0.5,0],
                        "indexes": [0,1,2, 2,1,3],
                        "uv": [0,0,1,0,0,1,1,1],
                        "nuv": [0,0,1,0,0,1,1,1],
                        "minPos": [-0.5,-0.5,0],
                        "maxPos": [0.5,0.5,0]
                    },
                    "isUuid": true,
                    "imageUuidOrDatabaseUri": `${uuid}@6c48a`,
                    "atlasUuid": ""
                },
                "ver": "1.0.12",
                "imported": true,
                "files": [".json"],
                "subMetas": {}
            }
        },
        "userData": {
            "type": "sprite-frame",
            "fixAlphaTransparencyArtifacts": false,
            "hasAlpha": true
        }
    };

    fs.writeFileSync(path.join(tilesDir, file + '.meta'), JSON.stringify(meta, null, 2) + '\n');
    console.log(`[OK] ${file}.meta (uuid: ${uuid})`);
}

// 也为 tiles 目录本身生成 meta
const dirMetaPath = path.join(tilesDir + '.meta');
if (!fs.existsSync(dirMetaPath)) {
    const dirMeta = {
        "ver": "1.2.0",
        "importer": "directory",
        "imported": true,
        "uuid": generateUUID(),
        "files": [],
        "subMetas": {},
        "userData": {
            "compressionType": {},
            "isRemoteBundle": {}
        }
    };
    fs.writeFileSync(dirMetaPath, JSON.stringify(dirMeta, null, 2) + '\n');
    console.log(`[OK] tiles.meta (directory)`);
}

console.log('\nDone!');
