/**
 * 修复图片 meta 文件：将 type 从 texture 改为 sprite-frame
 * 添加 spriteFrame 子资源，使 resources.load('xxx/spriteFrame', SpriteFrame) 能正确加载
 */
const fs = require('fs');
const path = require('path');

const imagesDir = path.join(__dirname, '..', 'assets', 'resources', 'images');

function findMetaFiles(dir) {
    const results = [];
    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
        const fullPath = path.join(dir, item.name);
        if (item.isDirectory()) {
            results.push(...findMetaFiles(fullPath));
        } else if (item.name.endsWith('.png.meta')) {
            results.push(fullPath);
        }
    }
    return results;
}

const metaFiles = findMetaFiles(imagesDir);
let fixedCount = 0;

for (const metaPath of metaFiles) {
    try {
        const content = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        
        // 如果已经是 sprite-frame 类型，跳过
        if (content.userData && content.userData.type === 'sprite-frame') {
            console.log(`[SKIP] ${path.relative(imagesDir, metaPath)} - already sprite-frame`);
            continue;
        }
        
        const imageUuid = content.uuid;
        
        // 修改 userData.type 为 sprite-frame
        content.userData.type = 'sprite-frame';
        // 移除 redirect（texture 类型才需要）
        delete content.userData.redirect;
        
        // 确保 subMetas 中有 spriteFrame 子资源
        if (!content.subMetas['f9941']) {
            content.subMetas['f9941'] = {
                "importer": "sprite-frame",
                "uuid": `${imageUuid}@f9941`,
                "displayName": content.subMetas['6c48a']?.displayName || '',
                "id": "f9941",
                "name": "spriteFrame",
                "userData": {
                    "trimType": "auto",
                    "trimThreshold": 1,
                    "rotated": false,
                    "offsetX": 0,
                    "offsetY": 0,
                    "trimX": 0,
                    "trimY": 0,
                    "width": 0,
                    "height": 0,
                    "rawWidth": 0,
                    "rawHeight": 0,
                    "borderTop": 0,
                    "borderBottom": 0,
                    "borderLeft": 0,
                    "borderRight": 0,
                    "packable": true,
                    "pixelsToUnit": 100,
                    "pivotX": 0.5,
                    "pivotY": 0.5,
                    "meshType": 0,
                    "vertices": {
                        "rawPosition": [-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0],
                        "indexes": [0, 1, 2, 2, 1, 3],
                        "uv": [0, 0, 1, 0, 0, 1, 1, 1],
                        "nuv": [0, 0, 1, 0, 0, 1, 1, 1],
                        "minPos": [-0.5, -0.5, 0],
                        "maxPos": [0.5, 0.5, 0]
                    },
                    "isUuid": true,
                    "imageUuidOrDatabaseUri": `${imageUuid}@6c48a`,
                    "atlasUuid": ""
                },
                "ver": "1.0.12",
                "imported": true,
                "files": [
                    ".json"
                ],
                "subMetas": {}
            };
        }
        
        fs.writeFileSync(metaPath, JSON.stringify(content, null, 2) + '\n');
        fixedCount++;
        console.log(`[FIXED] ${path.relative(imagesDir, metaPath)}`);
    } catch (e) {
        console.error(`[ERROR] ${metaPath}: ${e.message}`);
    }
}

console.log(`\nDone! Fixed ${fixedCount}/${metaFiles.length} meta files.`);
