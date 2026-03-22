/**
 * MapRenderer - 地图渲染
 * 负责格子节点创建、显示更新（tile纹理/颜色）、迷雾、小地图渲染
 */

import {
    Node, Label, Sprite, Color, SpriteFrame, UITransform, Vec3, tween, Tween, Mask,
} from 'cc';
import { UIFactory } from '../ui/UIFactory';
import { COLORS } from '../ui/Colors';
import { ResourceManager } from '../core/ResourceManager';
import { MapData, CellType, MapEntity } from './MapGenerator';
import { FloorConfigs, Monsters, Bosses, Items } from '../data/GameData';
import { GameState } from '../data/GameState';
import { HeroAnimator } from '../core/HeroAnimator';
import { EntityAnimator } from '../core/EntityAnimator';

export class MapRenderer {
    public mapContainer!: Node;
    public mapViewport!: Node;
    public cellNodes: Node[][] = [];
    public cellSize: number = 40;

    // 英雄动画
    public heroAnimator: HeroAnimator | null = null;
    public heroImgNode: Node | null = null;

    /** cell 点击回调 */
    public onCellClick: ((x: number, y: number) => void) | null = null;

    /** 构建地图视口 */
    public buildViewport(mapPanel: Node, topBarHeight: number): void {
        const W = UIFactory.DESIGN_WIDTH;
        const H = UIFactory.DESIGN_HEIGHT;
        const whiteSF = UIFactory.whiteSF;

        const vpH = H - topBarHeight;
        this.mapViewport = UIFactory.mkNode('MapViewport', mapPanel, W, vpH);
        this.mapViewport.setPosition(0, -topBarHeight / 2, 0);
        this.mapViewport.addComponent(Mask);

        // 视口背景 — 使用迷宫墙壁暗色，确保边缘不会露出白色
        const mapBg = UIFactory.mkNode('MapBg', this.mapViewport, W, vpH);
        const vpSp = mapBg.addComponent(Sprite);
        vpSp.type = Sprite.Type.SIMPLE;
        vpSp.sizeMode = Sprite.SizeMode.CUSTOM;
        vpSp.spriteFrame = whiteSF;
        vpSp.color = COLORS.WALL_DARK;  // 深巧克力暗墙色，与迷宫墙壁融为一体

        // 地图容器
        this.mapContainer = UIFactory.mkNode('MapContainer', this.mapViewport, 0, 0);
    }

    /** 创建地图格子节点 */
    public renderMap(mapData: MapData): void {
        if (!this.mapContainer) return;
        const config = FloorConfigs[mapData.floor] || FloorConfigs[8];
        this.cellSize = config.cellPixels;
        const size = mapData.width;
        const whiteSF = UIFactory.whiteSF;

        this.mapContainer.removeAllChildren();
        this.cellNodes = [];

        const containerSize = size * this.cellSize;
        const ut = this.mapContainer.getComponent(UITransform);
        if (ut) ut.setContentSize(containerSize, containerSize);

        // 🌈 迷宫边框装饰 — 暖色彩虹渐变边框
        this.buildMapBorder(containerSize, whiteSF);

        // 预加载本层怪物图片
        this.preloadFloorImages(mapData);

        for (let y = 0; y < size; y++) {
            this.cellNodes[y] = [];
            for (let x = 0; x < size; x++) {
                const cellNode = new Node(`cell_${x}_${y}`);
                this.mapContainer.addChild(cellNode);

                const cellUT = cellNode.addComponent(UITransform);
                cellUT.setContentSize(this.cellSize, this.cellSize);
                cellUT.setAnchorPoint(0, 1);

                const sprite = cellNode.addComponent(Sprite);
                sprite.type = Sprite.Type.SIMPLE;
                sprite.sizeMode = Sprite.SizeMode.CUSTOM;
                sprite.spriteFrame = whiteSF;

                // 图片精灵子节点
                const imgNode = new Node('img');
                cellNode.addChild(imgNode);
                const imgUT = imgNode.addComponent(UITransform);
                const imgSize = Math.max(this.cellSize - 4, 12);
                imgUT.setContentSize(imgSize, imgSize);
                imgUT.setAnchorPoint(0.5, 0.5);
                const imgSprite = imgNode.addComponent(Sprite);
                imgSprite.type = Sprite.Type.SIMPLE;
                imgSprite.sizeMode = Sprite.SizeMode.CUSTOM;
                imgSprite.spriteFrame = whiteSF;
                imgSprite.color = new Color(0, 0, 0, 0);
                imgNode.setPosition(this.cellSize / 2, -this.cellSize / 2, 0);
                imgNode.active = false;

                // emoji 图标子节点
                const iconNode = new Node('icon');
                cellNode.addChild(iconNode);
                const iconUT = iconNode.addComponent(UITransform);
                iconUT.setContentSize(this.cellSize, this.cellSize);
                iconUT.setAnchorPoint(0.5, 0.5);
                const iconLabel = iconNode.addComponent(Label);
                iconLabel.string = '';
                iconLabel.fontSize = Math.max(Math.floor(this.cellSize * 0.65), 10);
                iconLabel.lineHeight = this.cellSize;
                iconLabel.horizontalAlign = Label.HorizontalAlign.CENTER;
                iconLabel.verticalAlign = Label.VerticalAlign.CENTER;
                iconLabel.overflow = Label.Overflow.SHRINK;
                iconLabel.enableWrapText = false;
                iconNode.setPosition(this.cellSize / 2, -this.cellSize / 2, 0);
                iconNode.active = false;

                cellNode.setPosition(
                    x * this.cellSize - containerSize / 2,
                    containerSize / 2 - y * this.cellSize,
                    0
                );

                this.cellNodes[y][x] = cellNode;

                const cx = x, cy = y;
                cellNode.on(Node.EventType.TOUCH_END, () => {
                    this.onCellClick?.(cx, cy);
                });
            }
        }
    }

    /** 刷新全部格子显示 */
    public refreshDisplay(mapData: MapData): void {
        const size = mapData.width;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                this.updateCellDisplay(mapData, x, y);
            }
        }
    }

    /** 镜头跟随玩家（带边界限制，保证地图始终覆盖整个视口） */
    public centerCamera(mapData: MapData): void {
        if (!this.mapContainer || !this.mapViewport) return;
        const containerSize = mapData.width * this.cellSize;

        // 玩家在 mapContainer 中的本地坐标（以容器中心为原点）
        const px = GameState.player.x * this.cellSize + this.cellSize / 2 - containerSize / 2;
        const py = containerSize / 2 - GameState.player.y * this.cellSize - this.cellSize / 2;

        // 摄像机目标位置（反向偏移让玩家居中）
        let targetX = -px;
        let targetY = -py;

        // 获取视口尺寸用于边界限制
        const vpUT = this.mapViewport.getComponent(UITransform);
        if (vpUT) {
            const vpW = vpUT.width;
            const vpH = vpUT.height;

            // 只在地图尺寸 > 视口尺寸时做边界限制
            // 地图容器的 position 就是容器中心相对于视口中心的偏移
            // 容器左边缘 = targetX - containerSize/2，不能超过视口左边缘 -vpW/2
            // 容器右边缘 = targetX + containerSize/2，不能小于视口右边缘 vpW/2
            if (containerSize > vpW) {
                const maxX = containerSize / 2 - vpW / 2;
                const minX = -(containerSize / 2 - vpW / 2);
                targetX = Math.max(minX, Math.min(maxX, targetX));
            } else {
                // 地图比视口小，居中显示
                targetX = 0;
            }

            if (containerSize > vpH) {
                const maxY = containerSize / 2 - vpH / 2;
                const minY = -(containerSize / 2 - vpH / 2);
                targetY = Math.max(minY, Math.min(maxY, targetY));
            } else {
                // 地图比视口矮时，顶部贴合视口顶部（紧贴状态栏底边）
                targetY = (vpH - containerSize) / 2;
            }
        }

        Tween.stopAllByTarget(this.mapContainer);
        tween(this.mapContainer)
            .to(0.15, { position: new Vec3(targetX, targetY, 0) })
            .start();
    }

    // --- 内部方法 ---

    /** 🌈 绘制迷宫外围装饰边框 */
    private buildMapBorder(containerSize: number, whiteSF: SpriteFrame): void {
        const borderWidth = 6;
        const half = containerSize / 2;
        // 彩虹七色
        const rainbowColors = [
            new Color(255, 120, 100, 200),  // 暖红
            new Color(255, 170, 70, 200),   // 暖橙
            new Color(255, 215, 70, 200),   // 暖黄
            new Color(130, 210, 130, 200),  // 暖绿
            new Color(90, 200, 200, 200),   // 暖青
            new Color(110, 160, 255, 200),  // 暖蓝
            new Color(185, 140, 255, 200),  // 暖紫
        ];

        // 四条边框，每条分成7段彩虹色
        const segLen = containerSize / rainbowColors.length;

        // 顶边
        rainbowColors.forEach((c, i) => {
            const seg = new Node(`BorderTop${i}`);
            this.mapContainer.addChild(seg);
            const sut = seg.addComponent(UITransform);
            sut.setContentSize(segLen + 1, borderWidth);
            sut.setAnchorPoint(0.5, 0.5);
            const sp = seg.addComponent(Sprite);
            sp.type = Sprite.Type.SIMPLE; sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.spriteFrame = whiteSF; sp.color = c;
            seg.setPosition(-half + segLen * i + segLen / 2, half + borderWidth / 2, 0);
        });
        // 底边（反向彩虹）
        const revColors = [...rainbowColors].reverse();
        revColors.forEach((c, i) => {
            const seg = new Node(`BorderBot${i}`);
            this.mapContainer.addChild(seg);
            const sut = seg.addComponent(UITransform);
            sut.setContentSize(segLen + 1, borderWidth);
            sut.setAnchorPoint(0.5, 0.5);
            const sp = seg.addComponent(Sprite);
            sp.type = Sprite.Type.SIMPLE; sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.spriteFrame = whiteSF; sp.color = c;
            seg.setPosition(-half + segLen * i + segLen / 2, -half - borderWidth / 2, 0);
        });
        // 左边
        rainbowColors.forEach((c, i) => {
            const seg = new Node(`BorderLeft${i}`);
            this.mapContainer.addChild(seg);
            const sut = seg.addComponent(UITransform);
            sut.setContentSize(borderWidth, segLen + 1);
            sut.setAnchorPoint(0.5, 0.5);
            const sp = seg.addComponent(Sprite);
            sp.type = Sprite.Type.SIMPLE; sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.spriteFrame = whiteSF; sp.color = c;
            seg.setPosition(-half - borderWidth / 2, half - segLen * i - segLen / 2, 0);
        });
        // 右边（反向）
        revColors.forEach((c, i) => {
            const seg = new Node(`BorderRight${i}`);
            this.mapContainer.addChild(seg);
            const sut = seg.addComponent(UITransform);
            sut.setContentSize(borderWidth, segLen + 1);
            sut.setAnchorPoint(0.5, 0.5);
            const sp = seg.addComponent(Sprite);
            sp.type = Sprite.Type.SIMPLE; sp.sizeMode = Sprite.SizeMode.CUSTOM;
            sp.spriteFrame = whiteSF; sp.color = c;
            seg.setPosition(half + borderWidth / 2, half - segLen * i - segLen / 2, 0);
        });

        // 四个角落小圆点装饰
        const cornerEmojis = ['🌟', '⭐', '✨', '💫'];
        const cornerPositions = [
            { x: -half - 12, y: half + 12 },
            { x: half + 12, y: half + 12 },
            { x: -half - 12, y: -half - 12 },
            { x: half + 12, y: -half - 12 },
        ];
        cornerPositions.forEach((pos, i) => {
            const cornerLabel = UIFactory.mkLabel(`MapCorner${i}`, this.mapContainer, 16, cornerEmojis[i],
                new Color(255, 255, 255, 180), 24, 24);
            cornerLabel.node.setPosition(pos.x, pos.y, 0);
        });
    }

    private preloadFloorImages(mapData: MapData): void {
        for (const entity of mapData.entities) {
            const imgPath = ResourceManager.getEntityImgPath(entity.monsterId || '', Monsters, Bosses);
            if (imgPath) ResourceManager.loadImage(imgPath);
        }
    }

    private updateCellDisplay(mapData: MapData, x: number, y: number): void {
        if (!this.cellNodes[y]?.[x]) return;

        const node = this.cellNodes[y][x];
        const sprite = node.getComponent(Sprite);
        if (!sprite) return;

        const imgNode = node.getChildByName('img');
        const iconNode = node.getChildByName('icon');
        const imgSprite = imgNode?.getComponent(Sprite);
        const iconLabel = iconNode?.getComponent(Label);

        const cellType = mapData.grid[y][x];
        const isFog = mapData.fog[y][x];
        const isVisited = mapData.visited[y][x];

        if (imgNode) imgNode.active = false;
        if (iconNode) iconNode.active = false;

        let color: Color;
        let tileName: string | null = null;

        if (isFog && !isVisited) {
            color = COLORS.FOG;
            tileName = 'fog';
        } else {
            switch (cellType) {
                case CellType.WALL:
                    color = this.getWallColor(mapData, x, y);
                    tileName = this.isWallLight(mapData, x, y) ? 'wall_light' : 'wall';
                    break;
                case CellType.FLOOR:
                    color = COLORS.FLOOR;
                    tileName = 'floor';
                    break;
                case CellType.PLAYER:
                    color = COLORS.FLOOR;
                    tileName = 'floor';
                    this.showEntityImage(imgNode, imgSprite, 'monsters/hero/imperial_myrmidon');
                    break;
                case CellType.ENEMY:
                    color = COLORS.FLOOR;
                    tileName = 'floor';
                    this.showEntityForCell(mapData, x, y, imgNode, imgSprite, iconNode, iconLabel);
                    break;
                case CellType.BOSS:
                    color = COLORS.FLOOR;
                    tileName = 'floor';
                    this.showEntityForCell(mapData, x, y, imgNode, imgSprite, iconNode, iconLabel);
                    break;
                case CellType.CHEST:
                    color = COLORS.FLOOR;
                    tileName = 'floor';
                    this.showCellIcon(iconNode, iconLabel, '🧰');
                    break;
                case CellType.SHOP:
                    color = COLORS.WALL;
                    tileName = 'wall';
                    this.showCellIcon(iconNode, iconLabel, '🏪');
                    break;
                case CellType.STAIRS:
                    color = COLORS.STAIRS;
                    tileName = 'stairs';
                    this.showCellIcon(iconNode, iconLabel, '🚪');
                    break;
                case CellType.HIDDEN:
                    color = COLORS.HIDDEN;
                    tileName = 'wall';
                    break;
                case CellType.DOOR: {
                    color = COLORS.FLOOR;
                    tileName = 'floor';
                    const doorEnt = mapData.entities.find(e => e.x === x && e.y === y && e.type === 'door');
                    if (doorEnt && doorEnt.isEndPortal) {
                        this.showCellIcon(iconNode, iconLabel, '🌟');
                    } else {
                        this.showCellIcon(iconNode, iconLabel, '🌀');
                    }
                    break;
                }
                case CellType.PICKUP: {
                    color = COLORS.FLOOR;
                    tileName = 'floor';
                    const pickupEnt = mapData.entities.find(e => e.x === x && e.y === y && e.type === 'pickup');
                    if (pickupEnt && !pickupEnt.collected && pickupEnt.pickupId) {
                        const itemData = Items[pickupEnt.pickupId];
                        this.showCellIcon(iconNode, iconLabel, itemData ? itemData.emoji : '✨');
                    } else {
                        this.showCellIcon(iconNode, iconLabel, '✨');
                    }
                    break;
                }
                default:
                    color = COLORS.WALL;
                    tileName = 'wall';
                    break;
            }
        }

        const tileSF = tileName ? ResourceManager.getTileSF(tileName) : null;
        if (tileSF) {
            sprite.spriteFrame = tileSF;
            sprite.color = Color.WHITE;
        } else {
            sprite.spriteFrame = UIFactory.whiteSF;
            sprite.color = color;
        }
    }

    private getWallColor(mapData: MapData, x: number, y: number): Color {
        return this.isWallLight(mapData, x, y) ? COLORS.WALL_LIGHT : COLORS.WALL;
    }

    private isWallLight(mapData: MapData, x: number, y: number): boolean {
        const size = mapData.width;
        const grid = mapData.grid;
        const hasFloorAbove = y > 0 && grid[y - 1][x] !== CellType.WALL && grid[y - 1][x] !== CellType.HIDDEN;
        const hasFloorLeft = x > 0 && grid[y][x - 1] !== CellType.WALL && grid[y][x - 1] !== CellType.HIDDEN;
        const hasFloorBelow = y < size - 1 && grid[y + 1][x] !== CellType.WALL && grid[y + 1][x] !== CellType.HIDDEN;
        const hasFloorRight = x < size - 1 && grid[y][x + 1] !== CellType.WALL && grid[y][x + 1] !== CellType.HIDDEN;
        return hasFloorAbove || hasFloorLeft || hasFloorBelow || hasFloorRight;
    }

    private showEntityImage(imgNode: Node | null, imgSprite: Sprite | null | undefined, imgPath: string): void {
        if (!imgNode || !imgSprite) return;
        const sf = ResourceManager.getImage(imgPath);
        if (sf) {
            imgSprite.spriteFrame = sf;
            imgSprite.color = Color.WHITE;
            imgNode.active = true;

            if (imgPath === 'monsters/hero/imperial_myrmidon') {
                this.heroImgNode = imgNode;
                let animator = imgNode.getComponent(HeroAnimator);
                if (!animator) animator = imgNode.addComponent(HeroAnimator);
                this.heroAnimator = animator;
                animator.setBasePosition(imgNode.position);
                animator.playIdle();
            } else {
                let entityAnim = imgNode.getComponent(EntityAnimator);
                if (!entityAnim) entityAnim = imgNode.addComponent(EntityAnimator);
                entityAnim.setBasePosition(imgNode.position);
                entityAnim.playIdle();
            }
        }
    }

    private showCellIcon(iconNode: Node | null, iconLabel: Label | null | undefined, emoji: string): void {
        if (!iconNode || !iconLabel) return;
        iconLabel.string = emoji;
        iconNode.active = true;
    }

    private showEntityForCell(
        mapData: MapData, x: number, y: number,
        imgNode: Node | null, imgSprite: Sprite | null | undefined,
        iconNode: Node | null, iconLabel: Label | null | undefined
    ): void {
        const entity = mapData.entities.find(e => e.x === x && e.y === y && e.alive);
        if (!entity) return;
        const imgPath = ResourceManager.getEntityImgPath(entity.monsterId || '', Monsters, Bosses);
        if (imgPath && ResourceManager.hasImage(imgPath)) {
            this.showEntityImage(imgNode, imgSprite, imgPath);
        } else if (imgPath) {
            ResourceManager.loadImage(imgPath);
        }
    }

    // ========== 小地图渲染 ==========

    public renderMinimap(minimapNode: Node, mapData: MapData, smallSize: number): void {
        minimapNode.removeAllChildren();
        const mapSize = Math.max(mapData.width, mapData.height);
        const scale = smallSize / mapSize;
        const dotSize = Math.max(1.5, scale);
        this.renderMinimapDots(minimapNode, mapData, smallSize, scale, dotSize, false);
    }

    public renderExpandedMinimap(expandedContent: Node, mapData: MapData, expandedSize: number): void {
        expandedContent.removeAllChildren();
        const mapSize = Math.max(mapData.width, mapData.height);
        const scale = expandedSize / mapSize;
        const dotSize = Math.max(3, scale);
        this.renderMinimapDots(expandedContent, mapData, expandedSize, scale, dotSize, true);
    }

    private renderMinimapDots(parentNode: Node, mapData: MapData, mmSize: number, scale: number, dotSize: number, isExpanded: boolean): void {
        // 🌈 暖色彩虹风格小地图
        const MM_COLORS = {
            wall:    new Color(140, 100, 75),     // 暖棕墙壁
            floor:   new Color(235, 225, 205),    // 暖米地板
            player:  new Color(255, 160, 80),     // 暖橙玩家
            enemy:   new Color(255, 110, 100),    // 暖红敌人
            boss:    new Color(255, 80, 60),      // 珊瑚红 Boss
            chest:   new Color(255, 210, 60),     // 暖金宝箱
            shop:    new Color(160, 210, 130),    // 暖黄绿商店
            stairs:  new Color(120, 210, 100),    // 暖绿楼梯
            portal:  new Color(255, 180, 120),    // 暖杏传送门
            portalEnd: new Color(255, 220, 80),   // 暖金终点门
            pickup:  new Color(140, 220, 130),    // 暖绿拾取物
        };

        const whiteSF = UIFactory.whiteSF;

        for (let y = 0; y < mapData.height; y++) {
            for (let x = 0; x < mapData.width; x++) {
                if (mapData.fog[y][x] && !mapData.visited[y][x]) continue;

                const cellType = mapData.grid[y][x];
                let dotColor: Color;

                switch (cellType) {
                    case CellType.WALL:
                    case CellType.HIDDEN:
                        dotColor = MM_COLORS.wall; break;
                    case CellType.PLAYER:
                        dotColor = MM_COLORS.player; break;
                    case CellType.ENEMY: {
                        const ent = mapData.entities.find(e => e.x === x && e.y === y && e.type === 'enemy');
                        dotColor = (ent && ent.alive) ? MM_COLORS.enemy : MM_COLORS.floor; break;
                    }
                    case CellType.BOSS: {
                        const bEnt = mapData.entities.find(e => e.x === x && e.y === y && e.type === 'boss');
                        dotColor = (bEnt && bEnt.alive) ? MM_COLORS.boss : MM_COLORS.floor; break;
                    }
                    case CellType.CHEST: dotColor = MM_COLORS.chest; break;
                    case CellType.SHOP: dotColor = MM_COLORS.shop; break;
                    case CellType.STAIRS: dotColor = MM_COLORS.stairs; break;
                    case CellType.DOOR: {
                        const dEnt = mapData.entities.find(e => e.x === x && e.y === y && e.type === 'door');
                        dotColor = (dEnt && dEnt.isEndPortal) ? MM_COLORS.portalEnd : MM_COLORS.portal; break;
                    }
                    case CellType.PICKUP: {
                        const pEnt = mapData.entities.find(e => e.x === x && e.y === y && e.type === 'pickup');
                        dotColor = (pEnt && !pEnt.collected) ? MM_COLORS.pickup : MM_COLORS.floor; break;
                    }
                    default: dotColor = MM_COLORS.floor; break;
                }

                const dotNode = new Node('dot');
                parentNode.addChild(dotNode);
                const dotUT = dotNode.addComponent(UITransform);
                const playerMult = isExpanded ? 2.5 : 2;
                const sz = cellType === CellType.PLAYER ? dotSize * playerMult : dotSize;
                dotUT.setContentSize(sz, sz);
                dotUT.setAnchorPoint(0.5, 0.5);
                const dotSp = dotNode.addComponent(Sprite);
                dotSp.type = Sprite.Type.SIMPLE;
                dotSp.sizeMode = Sprite.SizeMode.CUSTOM;
                dotSp.spriteFrame = whiteSF;
                dotSp.color = dotColor;

                dotNode.setPosition(
                    x * scale - mmSize / 2 + scale / 2,
                    mmSize / 2 - y * scale - scale / 2,
                    0
                );
            }
        }
    }
}
