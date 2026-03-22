/**
 * ResourceManager - 资源加载与缓存管理
 * 管理图片 SpriteFrame 缓存、Tile 纹理缓存、白色 SpriteFrame 创建
 */

import { SpriteFrame, Texture2D, resources } from 'cc';
import { UIFactory } from '../ui/UIFactory';
import { EventManager, GameEvents } from './EventManager';

class ResourceManagerClass {
    /** 图片 SpriteFrame 缓存 (img path -> SpriteFrame) */
    private imgCache: Map<string, SpriteFrame> = new Map();
    /** 正在加载中的图片路径集合（防止重复加载） */
    private imgLoading: Set<string> = new Set();
    /** Tile 纹理缓存 (tile name -> SpriteFrame) */
    private tileCache: Map<string, SpriteFrame> = new Map();
    /** tiles 是否加载完毕 */
    private _tilesLoaded: boolean = false;
    /** 白色 SpriteFrame */
    private _whiteSF: SpriteFrame | null = null;
    /** 刷新回调（地图面板激活时调用） */
    private refreshCallback: (() => void) | null = null;

    public static readonly TILE_NAMES = ['wall', 'wall_light', 'wall_dark', 'floor', 'floor_visited', 'fog', 'stairs'];
    public static readonly HERO_IMG = 'monsters/hero/imperial_myrmidon';

    public get whiteSF(): SpriteFrame {
        if (!this._whiteSF) throw new Error('whiteSF not created!');
        return this._whiteSF;
    }

    public get tilesLoaded(): boolean {
        return this._tilesLoaded;
    }

    /** 设置地图刷新回调 */
    public setRefreshCallback(cb: () => void): void {
        this.refreshCallback = cb;
    }

    /** 创建白色 SpriteFrame（初始化时调用一次） */
    public createWhiteSpriteFrame(): void {
        const texture = new Texture2D();
        const width = 2;
        const height = 2;
        const data = new Uint8Array(width * height * 4);
        for (let i = 0; i < data.length; i++) { data[i] = 255; }

        texture.reset({ width, height, format: Texture2D.PixelFormat.RGBA8888 });
        texture.uploadData(data);

        this._whiteSF = new SpriteFrame();
        this._whiteSF.texture = texture;

        // 同步给 UIFactory
        UIFactory.whiteSF = this._whiteSF;
    }

    /** 预加载英雄图片 */
    public preloadHeroImage(): void {
        this.loadImage(ResourceManagerClass.HERO_IMG);
    }

    /** 预加载迷宫 tile 纹理 */
    public preloadTileTextures(): void {
        let loaded = 0;
        const total = ResourceManagerClass.TILE_NAMES.length;
        for (const name of ResourceManagerClass.TILE_NAMES) {
            const imgPath = `images/tiles/${name}/spriteFrame`;
            resources.load(imgPath, SpriteFrame, (err, sf) => {
                if (!err && sf) {
                    this.tileCache.set(name, sf);
                } else {
                    resources.load(`images/tiles/${name}/texture`, Texture2D, (err2, tex) => {
                        if (!err2 && tex) {
                            const frame = new SpriteFrame();
                            frame.texture = tex;
                            this.tileCache.set(name, frame);
                        }
                        loaded++;
                        if (loaded >= total) {
                            this._tilesLoaded = true;
                            this.refreshCallback?.();
                        }
                    });
                    return;
                }
                loaded++;
                if (loaded >= total) {
                    this._tilesLoaded = true;
                    this.refreshCallback?.();
                }
            });
        }
    }

    /** 获取 tile SpriteFrame，若未加载则返回 null */
    public getTileSF(name: string): SpriteFrame | null {
        return this.tileCache.get(name) || null;
    }

    /** 加载图片到缓存，加载完成后触发刷新 */
    public loadImage(imgPath: string, onLoaded?: (sf: SpriteFrame) => void): void {
        if (this.imgCache.has(imgPath)) {
            onLoaded?.(this.imgCache.get(imgPath)!);
            return;
        }
        if (this.imgLoading.has(imgPath)) return;
        this.imgLoading.add(imgPath);

        resources.load(`images/${imgPath}/spriteFrame`, SpriteFrame, (err, sf) => {
            if (!err && sf) {
                this.imgLoading.delete(imgPath);
                this.imgCache.set(imgPath, sf);
                onLoaded?.(sf);
                this.refreshCallback?.();
                return;
            }
            resources.load(`images/${imgPath}/texture`, Texture2D, (err2, tex) => {
                this.imgLoading.delete(imgPath);
                if (err2 || !tex) {
                    console.warn(`Failed to load image: images/${imgPath}`, err, err2);
                    return;
                }
                const spriteFrame = new SpriteFrame();
                spriteFrame.texture = tex;
                this.imgCache.set(imgPath, spriteFrame);
                onLoaded?.(spriteFrame);
                this.refreshCallback?.();
            });
        });
    }

    /** 获取已缓存的图片 SpriteFrame */
    public getImage(imgPath: string): SpriteFrame | null {
        return this.imgCache.get(imgPath) || null;
    }

    /** 图片是否已缓存 */
    public hasImage(imgPath: string): boolean {
        return this.imgCache.has(imgPath);
    }

    /** 获取怪物/Boss 的图片路径 */
    public getEntityImgPath(monsterId: string, monsters: Record<string, any>, bosses: Record<string, any>): string | null {
        const monster = monsters[monsterId] || bosses[monsterId];
        return monster?.img ? `monsters/${monster.img}` : null;
    }
}

/** 全局单例 */
export const ResourceManager = new ResourceManagerClass();
