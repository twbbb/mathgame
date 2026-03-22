/**
 * StoryPanel - 故事/对话面板
 * 🌈 暖色彩虹风格 - 温暖的故事氛围
 */

import { Node, Label, Sprite, Color, SpriteFrame, Component, UIOpacity, tween } from 'cc';
import { UIFactory } from '../UIFactory';
import { ResourceManager } from '../../core/ResourceManager';
import { StoryLine, StoryKey, Stories } from '../../systems/StorySystem';

export class StoryPanel {
    public node!: Node;

    private storySpeaker!: Label;
    private storyText!: Label;
    private storyAvatarNode!: Node;
    private storyAvatarSprite!: Sprite;
    private storyAvatarEmoji!: Label;
    private storyAvatarBg!: Node;

    // 故事播放状态
    private storyLines: StoryLine[] = [];
    private storyIndex: number = 0;
    private storyCallback: (() => void) | null = null;
    private isTyping: boolean = false;
    private typewriterTick: () => void = () => {};

    /** 所属 Component（用于 schedule/unschedule） */
    private owner: Component | null = null;

    public build(parent: Node): void {
        // 暖色半透明背景（温暖的焦糖色调，更亲切）
        this.node = UIFactory.mkPanel('StoryPanel', parent, new Color(90, 60, 40, 235));

        // 顶部彩虹装饰线
        const rainbowColors = [
            new Color(255, 100, 100), new Color(255, 160, 60), new Color(255, 210, 60),
            new Color(120, 210, 120), new Color(80, 200, 200), new Color(100, 160, 255),
            new Color(180, 130, 255),
        ];
        const barW = 720 / rainbowColors.length;
        rainbowColors.forEach((c, i) => {
            const seg = UIFactory.mkSpriteBg(`StoryTopBar${i}`, this.node, barW + 1, 4, c);
            seg.setPosition(-360 + barW * i + barW / 2, 637, 0);
        });

        // 角色头像区域
        const avatarSize = 120;
        const avatarX = -200;
        const avatarY = 160;

        // 头像背景框（暖金色）
        this.storyAvatarBg = UIFactory.mkNode('AvatarBg', this.node, avatarSize + 8, avatarSize + 8);
        this.storyAvatarBg.setPosition(avatarX, avatarY, 0);
        const avatarBgSp = this.storyAvatarBg.addComponent(Sprite);
        avatarBgSp.type = Sprite.Type.SIMPLE;
        avatarBgSp.sizeMode = Sprite.SizeMode.CUSTOM;
        avatarBgSp.spriteFrame = UIFactory.whiteSF;
        avatarBgSp.color = new Color(255, 200, 80, 200);

        // 头像图片节点
        this.storyAvatarNode = UIFactory.mkNode('AvatarImg', this.node, avatarSize, avatarSize);
        this.storyAvatarNode.setPosition(avatarX, avatarY, 0);
        this.storyAvatarSprite = this.storyAvatarNode.addComponent(Sprite);
        this.storyAvatarSprite.type = Sprite.Type.SIMPLE;
        this.storyAvatarSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.storyAvatarSprite.spriteFrame = UIFactory.whiteSF;
        this.storyAvatarNode.active = false;

        // 头像 emoji 兜底
        this.storyAvatarEmoji = UIFactory.mkLabel('AvatarEmoji', this.node, 36, '', Color.WHITE, 64, 64);
        this.storyAvatarEmoji.node.setPosition(avatarX, avatarY, 0);
        this.storyAvatarEmoji.overflow = Label.Overflow.SHRINK;

        // 说话者名字（暖金色）
        this.storySpeaker = UIFactory.mkLabel('Speaker', this.node, 30, '', new Color(255, 200, 80), 380, 44);
        this.storySpeaker.node.setPosition(70, 200, 0);
        this.storySpeaker.horizontalAlign = Label.HorizontalAlign.LEFT;

        // 对话文本（暖白色）
        this.storyText = UIFactory.mkLabel('StoryText', this.node, 26, '', new Color(255, 245, 230), 600, 200);
        this.storyText.node.setPosition(0, -30, 0);
        this.storyText.overflow = Label.Overflow.SHRINK;
        this.storyText.horizontalAlign = Label.HorizontalAlign.LEFT;
        this.storyText.verticalAlign = Label.VerticalAlign.TOP;

        // 提示文字（暖色）
        const hintLabel = UIFactory.mkLabel('StoryHint', this.node, 20, '点击屏幕继续...', new Color(200, 170, 130), 600, 30);
        hintLabel.node.setPosition(0, -300, 0);
        const hintOp = hintLabel.node.addComponent(UIOpacity);
        hintOp.opacity = 180;
        tween(hintOp)
            .to(1.5, { opacity: 255 }, { easing: 'sineInOut' })
            .to(1.5, { opacity: 120 }, { easing: 'sineInOut' })
            .union().repeatForever().start();

        // 点击屏幕推进故事
        this.node.on(Node.EventType.TOUCH_END, () => this.onStoryClick());
    }

    public setOwner(owner: Component): void {
        this.owner = owner;
    }

    /** 开始播放故事 */
    public playStory(storyKey: StoryKey, callback: () => void): void {
        const lines = Stories[storyKey];
        if (!lines || lines.length === 0) { callback(); return; }

        // 预加载故事中所有角色图片
        const imgPaths = new Set<string>();
        for (const line of lines) {
            if (line.img) imgPaths.add(line.img);
        }
        for (const imgPath of imgPaths) {
            ResourceManager.loadImage(imgPath);
        }

        this.storyLines = lines;
        this.storyIndex = 0;
        this.storyCallback = callback;
        this.node.active = true;
        this.showStoryLine();
    }

    private showStoryLine(): void {
        if (this.storyIndex >= this.storyLines.length) {
            if (this.storyCallback) {
                const cb = this.storyCallback;
                this.storyCallback = null;
                cb();
            }
            return;
        }

        const line = this.storyLines[this.storyIndex];
        this.storySpeaker.string = line.speaker;
        this.updateStoryAvatar(line);

        // 打字机效果
        this.isTyping = true;
        const fullText = line.text;
        let charIndex = 0;
        this.storyText.string = '';

        if (this.owner) {
            this.owner.unschedule(this.typewriterTick);
            const tick = () => {
                if (charIndex < fullText.length && this.storyText) {
                    charIndex++;
                    this.storyText.string = fullText.substring(0, charIndex);
                } else {
                    this.isTyping = false;
                    this.owner?.unschedule(this.typewriterTick);
                }
            };
            this.typewriterTick = tick;
            this.owner.schedule(tick, 0.03, fullText.length - 1);
        }
    }

    private updateStoryAvatar(line: StoryLine): void {
        const imgPath = line.img;
        if (imgPath) {
            this.storyAvatarBg.active = true;
            const cached = ResourceManager.getImage(imgPath);
            if (cached) {
                this.storyAvatarSprite.spriteFrame = cached;
                this.storyAvatarSprite.color = Color.WHITE;
                this.storyAvatarNode.active = true;
                this.storyAvatarEmoji.node.active = false;
            } else {
                this.storyAvatarNode.active = false;
                this.storyAvatarEmoji.string = line.emoji;
                this.storyAvatarEmoji.node.active = true;
                ResourceManager.loadImage(imgPath, (sf) => {
                    this.applyStoryAvatar(imgPath, sf);
                });
            }
        } else {
            this.storyAvatarBg.active = false;
            this.storyAvatarNode.active = false;
            this.storyAvatarEmoji.string = line.emoji;
            this.storyAvatarEmoji.node.active = true;
        }
    }

    private applyStoryAvatar(imgPath: string, sf: SpriteFrame): void {
        if (this.storyIndex < this.storyLines.length) {
            const currentLine = this.storyLines[this.storyIndex];
            if (currentLine.img === imgPath) {
                this.storyAvatarSprite.spriteFrame = sf;
                this.storyAvatarSprite.color = Color.WHITE;
                this.storyAvatarNode.active = true;
                this.storyAvatarEmoji.node.active = false;
            }
        }
    }

    private onStoryClick(): void {
        if (this.isTyping) {
            this.owner?.unschedule(this.typewriterTick);
            if (this.storyText && this.storyIndex < this.storyLines.length) {
                this.storyText.string = this.storyLines[this.storyIndex].text;
            }
            this.isTyping = false;
            return;
        }
        this.storyIndex++;
        this.showStoryLine();
    }
}
