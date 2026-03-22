/**
 * MapGenerator - 迷宫生成器
 * 使用 Wilson 算法（Loop-Erased Random Walk）生成无偏完美迷宫
 * 然后添加实体（怪物、宝箱、商店等）
 */

import {
    FloorConfigs, FloorMonsters, FloorBoss, Monsters, Bosses,
    randInt, shuffle, FloorConfig,
} from '../data/GameData';
import { GameState } from '../data/GameState';

// ========== 格子类型枚举 ==========

export const enum CellType {
    WALL = 0,
    FLOOR = 1,
    PLAYER = 2,
    ENEMY = 3,
    CHEST = 4,
    SHOP = 5,
    STAIRS = 6,
    HIDDEN = 7,
    BOSS = 8,
    DOOR = 9,
    PICKUP = 10,
}

// ========== 实体定义 ==========

export interface MapEntity {
    type: 'enemy' | 'boss' | 'chest' | 'shop' | 'stairs' | 'door' | 'hidden' | 'pickup';
    x: number;
    y: number;
    monsterId?: string;
    alive?: boolean;
    opened?: boolean;
    solved?: boolean;
    locked?: boolean;
    portalOrder?: number;
    onMainPath?: boolean;
    isEndPortal?: boolean;
    /** 分支传送门：传送到哪个主路径门（portalOrder 值） */
    teleportToMainOrder?: number;
    pickupId?: string;
    collected?: boolean;
    /** 传送门是否已使用（使用后不再触发） */
    used?: boolean;
}

// ========== 地图数据 ==========

export interface MapData {
    grid: number[][];
    entities: MapEntity[];
    playerStart: { x: number; y: number };
    stairsPos: { x: number; y: number };
    fog: boolean[][];
    visited: boolean[][];
    width: number;
    height: number;
    bossAlive: boolean;
    floor: number;
}

// ========== BFS 方向 ==========

const DIRS = [
    { dx: 0, dy: -1 }, // 上
    { dx: 0, dy: 1 },  // 下
    { dx: -1, dy: 0 }, // 左
    { dx: 1, dy: 0 },  // 右
];

export class MapGenerator {

    /**
     * 为指定层数生成完整地图
     */
    public static generate(floor: number): MapData {
        const config = FloorConfigs[floor] || FloorConfigs[8];
        const { logicalSize, renderSize } = config;

        // 1. 用 Wilson 算法生成逻辑迷宫
        const logicalMaze = MapGenerator.wilsonMaze(logicalSize, logicalSize);

        // 2. 扩展为渲染尺寸（每个逻辑格子 -> 2x2 + 1 墙壁边界）
        const grid = MapGenerator.expandMaze(logicalMaze, logicalSize, renderSize);

        // 3. 随机打通额外通道
        MapGenerator.openExtraPassages(grid, renderSize, floor);

        // 4. 随机挖小房间
        MapGenerator.carveRooms(grid, renderSize, floor);

        // 5. 找最长路径端点 (BFS x2)
        const { start, end } = MapGenerator.findFarthestPair(grid, renderSize);

        // 6. 设置起点为玩家位置
        grid[start.y][start.x] = CellType.FLOOR;

        // 7. 设置楼梯
        grid[end.y][end.x] = CellType.STAIRS;

        // 8. 初始化迷雾和访问数组
        const fog = Array.from({ length: renderSize }, () => new Array(renderSize).fill(true));
        const visited = Array.from({ length: renderSize }, () => new Array(renderSize).fill(false));

        // 9. 创建地图数据
        const mapData: MapData = {
            grid,
            entities: [],
            playerStart: start,
            stairsPos: end,
            fog,
            visited,
            width: renderSize,
            height: renderSize,
            bossAlive: FloorBoss[floor] !== undefined,
            floor,
        };

        // 10. 添加楼梯实体
        mapData.entities.push({
            type: 'stairs',
            x: end.x,
            y: end.y,
        });

        // 11. 放置 Boss（在楼梯旁边）
        MapGenerator.placeBoss(mapData, config, floor);

        // 12. 放置怪物
        MapGenerator.placeMonsters(mapData, config, floor);

        // 13. 放置宝箱（优先死胡同）
        MapGenerator.placeChests(mapData, config);

        // 14. 放置商店
        MapGenerator.placeShops(mapData, config);

        // 15. 放置传送门
        MapGenerator.placePortals(mapData, config);

        // 16. 放置隐藏墙壁
        MapGenerator.placeHiddenWalls(mapData, floor);

        // 17. 放置地面拾取物
        MapGenerator.placePickups(mapData, floor);

        return mapData;
    }

    // ============================================================
    // Wilson 算法 - 生成无偏均匀生成树（完美迷宫）
    // ============================================================

    private static wilsonMaze(cols: number, rows: number): boolean[][] {
        // inMaze[r][c] 标记是否已加入生成树
        const inMaze: boolean[][] = Array.from({ length: rows }, () => new Array(cols).fill(false));

        // 随机选一个格子作为树的初始节点
        inMaze[randInt(0, rows - 1)][randInt(0, cols - 1)] = true;

        // 对每个未加入的格子做 Loop-Erased Random Walk
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (inMaze[r][c]) continue;

                // path: 记录走过的路径
                const path: Array<{ r: number; c: number }> = [{ r, c }];
                const pathIndex = new Map<string, number>();
                pathIndex.set(`${r},${c}`, 0);

                let cr = r, cc = c;
                while (!inMaze[cr][cc]) {
                    const dirs = shuffle(DIRS);
                    let moved = false;
                    for (const d of dirs) {
                        const nr = cr + d.dy;
                        const nc = cc + d.dx;
                        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                            const key = `${nr},${nc}`;
                            if (pathIndex.has(key)) {
                                // Loop detected - erase the loop
                                const loopStart = pathIndex.get(key)!;
                                // 删除 loop 部分
                                for (let i = loopStart + 1; i < path.length; i++) {
                                    pathIndex.delete(`${path[i].r},${path[i].c}`);
                                }
                                path.length = loopStart + 1;
                            }
                            cr = nr;
                            cc = nc;
                            pathIndex.set(key, path.length);
                            path.push({ r: nr, c: nc });
                            moved = true;
                            break;
                        }
                    }
                    if (!moved) break;
                }

                // 把路径上所有格子加入生成树
                for (const p of path) {
                    inMaze[p.r][p.c] = true;
                }
            }
        }

        // 返回连接关系（逻辑迷宫用 inMaze 辅助，但我们需要通道信息）
        // 重新生成：为了获取实际的连接，我们改用标准 Wilson 并记录 "打通了哪些墙"
        return MapGenerator.wilsonWithWalls(cols, rows);
    }

    private static wilsonWithWalls(cols: number, rows: number): boolean[][] {
        // 使用扩展网格：(2*rows-1) x (2*cols-1)
        // 奇数坐标=格子中心，偶数坐标=墙壁
        const h = 2 * rows - 1;
        const w = 2 * cols - 1;
        const maze: boolean[][] = Array.from({ length: h }, () => new Array(w).fill(false));

        // 标记所有逻辑格子中心为 true
        const inTree: boolean[][] = Array.from({ length: rows }, () => new Array(cols).fill(false));

        // 随机初始节点
        const startR = randInt(0, rows - 1);
        const startC = randInt(0, cols - 1);
        inTree[startR][startC] = true;
        maze[startR * 2][startC * 2] = true;

        const allCells: Array<{ r: number; c: number }> = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (r !== startR || c !== startC) {
                    allCells.push({ r, c });
                }
            }
        }

        // 打乱顺序
        const shuffledCells = shuffle(allCells);

        for (const cell of shuffledCells) {
            if (inTree[cell.r][cell.c]) continue;

            // Loop-Erased Random Walk
            const path: Array<{ r: number; c: number }> = [{ r: cell.r, c: cell.c }];
            const visited = new Map<string, number>();
            visited.set(`${cell.r},${cell.c}`, 0);

            let cr = cell.r, cc = cell.c;
            while (!inTree[cr][cc]) {
                const dirs = shuffle([
                    { dr: -1, dc: 0 },
                    { dr: 1, dc: 0 },
                    { dr: 0, dc: -1 },
                    { dr: 0, dc: 1 },
                ]);

                let moved = false;
                for (const d of dirs) {
                    const nr = cr + d.dr;
                    const nc = cc + d.dc;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                        const key = `${nr},${nc}`;
                        if (visited.has(key)) {
                            // 擦除环
                            const loopStart = visited.get(key)!;
                            for (let i = loopStart + 1; i < path.length; i++) {
                                visited.delete(`${path[i].r},${path[i].c}`);
                            }
                            path.length = loopStart + 1;
                        }
                        cr = nr;
                        cc = nc;
                        visited.set(key, path.length);
                        path.push({ r: nr, c: nc });
                        moved = true;
                        break;
                    }
                }
                if (!moved) break;
            }

            // 加入生成树，打通路径上的墙
            for (let i = 0; i < path.length; i++) {
                const p = path[i];
                inTree[p.r][p.c] = true;
                maze[p.r * 2][p.c * 2] = true;

                if (i < path.length - 1) {
                    const next = path[i + 1];
                    // 打通两个相邻格子之间的墙
                    const wallR = p.r + next.r; // = p.r*2 + (next.r - p.r) = 两者中间
                    const wallC = p.c + next.c;
                    maze[wallR][wallC] = true;
                }
            }
        }

        return maze;
    }

    // ============================================================
    // 扩展迷宫到渲染网格
    // ============================================================

    private static expandMaze(maze: boolean[][], logicalSize: number, renderSize: number): number[][] {
        const grid: number[][] = Array.from({ length: renderSize }, () =>
            new Array(renderSize).fill(CellType.WALL)
        );

        const mazeH = 2 * logicalSize - 1;
        const mazeW = 2 * logicalSize - 1;

        // 偏移量（让迷宫居中）
        const offsetY = 1;
        const offsetX = 1;

        for (let r = 0; r < mazeH && r + offsetY < renderSize; r++) {
            for (let c = 0; c < mazeW && c + offsetX < renderSize; c++) {
                if (maze[r][c]) {
                    grid[r + offsetY][c + offsetX] = CellType.FLOOR;
                }
            }
        }

        return grid;
    }

    // ============================================================
    // 额外打通通道（低层多打通，高层少打通）
    // ============================================================

    private static openExtraPassages(grid: number[][], size: number, floor: number): void {
        const maxExtra = Math.max(1, Math.floor((9 - floor) * size * 0.02));
        let opened = 0;

        for (let attempt = 0; attempt < maxExtra * 10 && opened < maxExtra; attempt++) {
            const x = randInt(2, size - 3);
            const y = randInt(2, size - 3);

            if (grid[y][x] !== CellType.WALL) continue;

            // 检查是否可以打通（两侧有地板）
            const hOpen = grid[y][x - 1] === CellType.FLOOR && grid[y][x + 1] === CellType.FLOOR;
            const vOpen = grid[y - 1][x] === CellType.FLOOR && grid[y + 1][x] === CellType.FLOOR;

            if (hOpen || vOpen) {
                grid[y][x] = CellType.FLOOR;
                opened++;
            }
        }
    }

    // ============================================================
    // 挖小房间
    // ============================================================

    private static carveRooms(grid: number[][], size: number, floor: number): void {
        const roomCount = randInt(1, Math.max(1, Math.floor(floor * 0.5)));

        for (let i = 0; i < roomCount; i++) {
            const rx = randInt(3, size - 5);
            const ry = randInt(3, size - 5);
            const rw = randInt(2, 3);
            const rh = randInt(2, 3);

            // 检查区域内是否有通道连接
            let hasConnection = false;
            for (let y = ry - 1; y <= ry + rh && !hasConnection; y++) {
                for (let x = rx - 1; x <= rx + rw && !hasConnection; x++) {
                    if (y >= 0 && y < size && x >= 0 && x < size && grid[y][x] === CellType.FLOOR) {
                        hasConnection = true;
                    }
                }
            }

            if (hasConnection) {
                for (let y = ry; y < ry + rh && y < size - 1; y++) {
                    for (let x = rx; x < rx + rw && x < size - 1; x++) {
                        grid[y][x] = CellType.FLOOR;
                    }
                }
            }
        }
    }

    // ============================================================
    // 找最远的两个点作为起点和终点（两次BFS）
    // ============================================================

    private static findFarthestPair(
        grid: number[][],
        size: number
    ): { start: { x: number; y: number }; end: { x: number; y: number } } {
        // 找到第一个地板格作为BFS起点
        let firstFloor = { x: 1, y: 1 };
        outer:
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (grid[y][x] === CellType.FLOOR) {
                    firstFloor = { x, y };
                    break outer;
                }
            }
        }

        // 第一次 BFS：找到离 firstFloor 最远的点
        const far1 = MapGenerator.bfsFarthest(grid, size, firstFloor.x, firstFloor.y);

        // 第二次 BFS：找到离 far1 最远的点
        const far2 = MapGenerator.bfsFarthest(grid, size, far1.x, far1.y);

        return { start: far1, end: far2 };
    }

    private static bfsFarthest(
        grid: number[][],
        size: number,
        startX: number,
        startY: number
    ): { x: number; y: number } {
        const dist: number[][] = Array.from({ length: size }, () => new Array(size).fill(-1));
        const queue: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
        dist[startY][startX] = 0;

        let farthest = { x: startX, y: startY };
        let maxDist = 0;

        while (queue.length > 0) {
            const cur = queue.shift()!;

            for (const d of DIRS) {
                const nx = cur.x + d.dx;
                const ny = cur.y + d.dy;

                if (nx >= 0 && nx < size && ny >= 0 && ny < size &&
                    grid[ny][nx] !== CellType.WALL && dist[ny][nx] === -1) {
                    dist[ny][nx] = dist[cur.y][cur.x] + 1;
                    queue.push({ x: nx, y: ny });

                    if (dist[ny][nx] > maxDist) {
                        maxDist = dist[ny][nx];
                        farthest = { x: nx, y: ny };
                    }
                }
            }
        }

        return farthest;
    }

    // ============================================================
    // BFS 最短路径
    // ============================================================

    public static bfsPath(
        grid: number[][],
        size: number,
        fromX: number,
        fromY: number,
        toX: number,
        toY: number
    ): Array<{ x: number; y: number }> {
        const dist: number[][] = Array.from({ length: size }, () => new Array(size).fill(-1));
        const prev: Array<Array<{ x: number; y: number } | null>> =
            Array.from({ length: size }, () => new Array(size).fill(null));

        const queue: Array<{ x: number; y: number }> = [{ x: fromX, y: fromY }];
        dist[fromY][fromX] = 0;

        while (queue.length > 0) {
            const cur = queue.shift()!;
            if (cur.x === toX && cur.y === toY) break;

            for (const d of DIRS) {
                const nx = cur.x + d.dx;
                const ny = cur.y + d.dy;

                if (nx >= 0 && nx < size && ny >= 0 && ny < size &&
                    grid[ny][nx] !== CellType.WALL && dist[ny][nx] === -1) {
                    dist[ny][nx] = dist[cur.y][cur.x] + 1;
                    prev[ny][nx] = { x: cur.x, y: cur.y };
                    queue.push({ x: nx, y: ny });
                }
            }
        }

        // 回溯路径
        const path: Array<{ x: number; y: number }> = [];
        let cur: { x: number; y: number } | null = { x: toX, y: toY };
        while (cur && (cur.x !== fromX || cur.y !== fromY)) {
            path.unshift(cur);
            cur = prev[cur.y][cur.x];
        }
        return path;
    }

    // ============================================================
    // 放置实体
    // ============================================================

    /** 获取所有空地板位置（不含起点和楼梯） */
    private static getEmptyFloors(mapData: MapData): Array<{ x: number; y: number }> {
        const occupied = new Set<string>();
        occupied.add(`${mapData.playerStart.x},${mapData.playerStart.y}`);
        occupied.add(`${mapData.stairsPos.x},${mapData.stairsPos.y}`);

        for (const entity of mapData.entities) {
            occupied.add(`${entity.x},${entity.y}`);
        }

        const floors: Array<{ x: number; y: number }> = [];
        for (let y = 0; y < mapData.height; y++) {
            for (let x = 0; x < mapData.width; x++) {
                if (mapData.grid[y][x] === CellType.FLOOR && !occupied.has(`${x},${y}`)) {
                    floors.push({ x, y });
                }
            }
        }

        return shuffle(floors);
    }

    /** 获取死胡同位置（只有一个相邻地板的地板格） */
    private static getDeadEnds(mapData: MapData): Array<{ x: number; y: number }> {
        const deadEnds: Array<{ x: number; y: number }> = [];
        const occupied = new Set<string>();
        occupied.add(`${mapData.playerStart.x},${mapData.playerStart.y}`);
        occupied.add(`${mapData.stairsPos.x},${mapData.stairsPos.y}`);
        for (const entity of mapData.entities) {
            occupied.add(`${entity.x},${entity.y}`);
        }

        for (let y = 1; y < mapData.height - 1; y++) {
            for (let x = 1; x < mapData.width - 1; x++) {
                if (mapData.grid[y][x] !== CellType.FLOOR) continue;
                if (occupied.has(`${x},${y}`)) continue;

                let openSides = 0;
                for (const d of DIRS) {
                    if (mapData.grid[y + d.dy][x + d.dx] !== CellType.WALL) openSides++;
                }
                if (openSides === 1) {
                    deadEnds.push({ x, y });
                }
            }
        }

        return shuffle(deadEnds);
    }

    /** 放置 Boss */
    private static placeBoss(mapData: MapData, _config: FloorConfig, floor: number): void {
        const bossId = FloorBoss[floor];
        if (!bossId) return;

        // 在楼梯旁边找一个位置放 Boss
        const { x: sx, y: sy } = mapData.stairsPos;
        for (const d of shuffle(DIRS)) {
            const nx = sx + d.dx;
            const ny = sy + d.dy;
            if (nx >= 0 && nx < mapData.width && ny >= 0 && ny < mapData.height &&
                mapData.grid[ny][nx] === CellType.FLOOR) {
                mapData.grid[ny][nx] = CellType.BOSS;
                mapData.entities.push({
                    type: 'boss',
                    x: nx,
                    y: ny,
                    monsterId: bossId,
                    alive: true,
                });
                return;
            }
        }
    }

    /** 放置怪物 */
    private static placeMonsters(mapData: MapData, config: FloorConfig, floor: number): void {
        const monsterPool = FloorMonsters[floor] || FloorMonsters[8];
        const floors = MapGenerator.getEmptyFloors(mapData);
        const count = Math.min(config.monsterCount, floors.length);

        for (let i = 0; i < count; i++) {
            const pos = floors[i];
            const monsterId = monsterPool[randInt(0, monsterPool.length - 1)];
            mapData.grid[pos.y][pos.x] = CellType.ENEMY;
            mapData.entities.push({
                type: 'enemy',
                x: pos.x,
                y: pos.y,
                monsterId,
                alive: true,
            });
        }
    }

    /** 放置宝箱（优先死胡同） */
    private static placeChests(mapData: MapData, config: FloorConfig): void {
        const deadEnds = MapGenerator.getDeadEnds(mapData);
        const extraFloors = MapGenerator.getEmptyFloors(mapData);
        const positions = [...deadEnds, ...extraFloors];
        const count = Math.min(config.chestCount, positions.length);

        for (let i = 0; i < count; i++) {
            const pos = positions[i];
            mapData.grid[pos.y][pos.x] = CellType.CHEST;
            mapData.entities.push({
                type: 'chest',
                x: pos.x,
                y: pos.y,
                opened: false,
                locked: true,
            });
        }
    }

    /** 放置商店（在墙壁上，距离起点 5~10 步可达） */
    private static placeShops(mapData: MapData, config: FloorConfig): void {
        const count = config.shopCount;
        if (count <= 0) return;

        const { x: px, y: py } = mapData.playerStart;

        // BFS 计算从起点到所有可达地板的步数
        const dist: number[][] = Array.from({ length: mapData.height }, () =>
            new Array(mapData.width).fill(-1));
        const queue: Array<{ x: number; y: number }> = [{ x: px, y: py }];
        dist[py][px] = 0;
        while (queue.length > 0) {
            const cur = queue.shift()!;
            for (const d of DIRS) {
                const nx = cur.x + d.dx;
                const ny = cur.y + d.dy;
                if (nx < 0 || nx >= mapData.width || ny < 0 || ny >= mapData.height) continue;
                if (dist[ny][nx] !== -1) continue;
                const cellType = mapData.grid[ny][nx];
                // 只穿过可通行格子（墙壁、商店、隐藏墙不可穿过）
                if (cellType === CellType.WALL || cellType === CellType.SHOP || cellType === CellType.HIDDEN) continue;
                dist[ny][nx] = dist[cur.y][cur.x] + 1;
                queue.push({ x: nx, y: ny });
            }
        }

        // 收集候选墙壁：至少有一面紧邻可达地板，且该地板距离起点 5~10 步
        const occupied = new Set<string>();
        for (const entity of mapData.entities) {
            occupied.add(`${entity.x},${entity.y}`);
        }

        const candidates: Array<{ x: number; y: number; minDist: number }> = [];
        for (let y = 1; y < mapData.height - 1; y++) {
            for (let x = 1; x < mapData.width - 1; x++) {
                if (mapData.grid[y][x] !== CellType.WALL) continue;
                if (occupied.has(`${x},${y}`)) continue;

                // 检查四邻是否有可达地板
                let bestDist = Infinity;
                for (const d of DIRS) {
                    const nx = x + d.dx;
                    const ny = y + d.dy;
                    if (dist[ny] !== undefined && dist[ny][nx] >= 0) {
                        bestDist = Math.min(bestDist, dist[ny][nx]);
                    }
                }
                // 相邻地板距离起点 5~10 步
                if (bestDist >= 5 && bestDist <= 10) {
                    candidates.push({ x, y, minDist: bestDist });
                }
            }
        }

        // 按距离排序后随机打散同距离的
        shuffle(candidates);
        candidates.sort((a, b) => a.minDist - b.minDist);

        // 如果 5~10 步内候选不够，放宽到 3~15 步
        if (candidates.length < count) {
            for (let y = 1; y < mapData.height - 1; y++) {
                for (let x = 1; x < mapData.width - 1; x++) {
                    if (mapData.grid[y][x] !== CellType.WALL) continue;
                    if (occupied.has(`${x},${y}`)) continue;
                    if (candidates.some(c => c.x === x && c.y === y)) continue;

                    let bestDist = Infinity;
                    for (const d of DIRS) {
                        const nx = x + d.dx;
                        const ny = y + d.dy;
                        if (dist[ny] !== undefined && dist[ny][nx] >= 0) {
                            bestDist = Math.min(bestDist, dist[ny][nx]);
                        }
                    }
                    if (bestDist >= 3 && bestDist <= 15) {
                        candidates.push({ x, y, minDist: bestDist });
                    }
                }
            }
        }

        const placed = Math.min(count, candidates.length);
        for (let i = 0; i < placed; i++) {
            const pos = candidates[i];
            mapData.grid[pos.y][pos.x] = CellType.SHOP;
            mapData.entities.push({
                type: 'shop',
                x: pos.x,
                y: pos.y,
            });
        }
    }

    /** 放置传送门（五步法，参考 math-dungeon 优化） */
    private static placePortals(mapData: MapData, config: FloorConfig): void {
        // 必须有楼梯才放传送门
        const stairsEntity = mapData.entities.find(e => e.type === 'stairs');
        if (!stairsEntity) return;

        const mapArea = mapData.width * mapData.height;
        // 动态数量：取配置值与面积自动计算的较大值，上限 12
        const autoCount = Math.min(Math.max(2, Math.floor(mapArea / 120)), 12);
        const count = Math.max(config.portalCount, autoCount);

        // 第1步：BFS 计算主路径（起点→楼梯）
        const path = MapGenerator.bfsPath(
            mapData.grid, mapData.width,
            mapData.playerStart.x, mapData.playerStart.y,
            mapData.stairsPos.x, mapData.stairsPos.y
        );

        // 路径太短（< 15 步），不放传送门
        if (path.length < 15) return;

        let portalOrder = 0;
        const mainPathPortals: MapEntity[] = [];
        const allPortalPositions: Array<{ x: number; y: number }> = [];

        // 第2步：放置「终点门」— 距楼梯 8~10 步（降级 6~12 步）
        let endPortalPlaced = false;
        for (const range of [[8, 10], [6, 12]]) {
            if (endPortalPlaced) break;
            for (let i = path.length - range[0]; i >= Math.max(0, path.length - range[1]); i--) {
                const pos = path[i];
                if (pos && mapData.grid[pos.y][pos.x] === CellType.FLOOR) {
                    mapData.grid[pos.y][pos.x] = CellType.DOOR;
                    const entity: MapEntity = {
                        type: 'door', x: pos.x, y: pos.y,
                        portalOrder: 9999, // 终点门序号最大，后面重新编号
                        onMainPath: true,
                        isEndPortal: true,
                    };
                    mapData.entities.push(entity);
                    mainPathPortals.push(entity);
                    allPortalPositions.push(pos);
                    endPortalPlaced = true;
                    break;
                }
            }
        }

        // 第3步：放置「起点门」— 距起点 10~20 步（降级 5~25 步）
        let startPortalIdx = -1;
        for (const range of [[10, 20], [5, 25]]) {
            if (startPortalIdx >= 0) break;
            for (let i = range[0]; i <= Math.min(range[1], path.length - 1); i++) {
                const pos = path[i];
                if (pos && mapData.grid[pos.y][pos.x] === CellType.FLOOR) {
                    mapData.grid[pos.y][pos.x] = CellType.DOOR;
                    const entity: MapEntity = {
                        type: 'door', x: pos.x, y: pos.y,
                        portalOrder: 0, // 起点门序号最小
                        onMainPath: true,
                        isEndPortal: false,
                    };
                    mapData.entities.push(entity);
                    mainPathPortals.unshift(entity); // 放在列表最前面
                    allPortalPositions.push(pos);
                    startPortalIdx = i;
                    break;
                }
            }
        }

        // 第4步：在主路径上间隔放置中间门（每 20~40 步一个）
        if (startPortalIdx >= 0) {
            const endIdx = endPortalPlaced
                ? path.findIndex(p => allPortalPositions.some(ap => ap.x === p.x && ap.y === p.y) && p !== path[startPortalIdx])
                : path.length - 1;

            const MIN_SPACING = 20;
            const TARGET_SPACING = Math.min(40, Math.max(20, Math.floor(path.length / (count + 1))));
            let lastPlacedIdx = startPortalIdx;
            const insertList: MapEntity[] = [];

            for (let i = startPortalIdx + TARGET_SPACING; i < (endIdx > startPortalIdx ? endIdx : path.length) - MIN_SPACING; i += TARGET_SPACING) {
                if (insertList.length + mainPathPortals.length >= count) break;
                const pos = path[i];
                if (!pos || mapData.grid[pos.y][pos.x] !== CellType.FLOOR) continue;

                // 确保与已有门间距足够
                const tooClose = allPortalPositions.some(ap =>
                    Math.abs(ap.x - pos.x) + Math.abs(ap.y - pos.y) < MIN_SPACING
                );
                if (tooClose) continue;

                mapData.grid[pos.y][pos.x] = CellType.DOOR;
                const entity: MapEntity = {
                    type: 'door', x: pos.x, y: pos.y,
                    portalOrder: 0, // 后面统一编号
                    onMainPath: true,
                    isEndPortal: false,
                };
                mapData.entities.push(entity);
                insertList.push(entity);
                allPortalPositions.push(pos);
                lastPlacedIdx = i;
            }

            // 把中间门插入 mainPathPortals（起点门和终点门之间）
            const endPortalEntity = mainPathPortals.find(e => e.isEndPortal);
            const insertIdx = endPortalEntity ? mainPathPortals.indexOf(endPortalEntity) : mainPathPortals.length;
            mainPathPortals.splice(insertIdx, 0, ...insertList);
        }

        // 重新编号主路径门的 portalOrder（0, 1, 2, ...）
        for (let i = 0; i < mainPathPortals.length; i++) {
            mainPathPortals[i].portalOrder = i;
        }
        portalOrder = mainPathPortals.length;

        // 第5步：在主路径之外放置「分支门」
        const remainingCount = count - mainPathPortals.length;
        if (remainingCount > 0) {
            // BFS 计算所有地板格距起点的距离
            const dist = MapGenerator.bfsDistances(
                mapData.grid, mapData.width,
                mapData.playerStart.x, mapData.playerStart.y
            );

            // 收集不在主路径上的、距起点 ≥ 10 步的空地板
            const pathSet = new Set(path.map(p => `${p.x},${p.y}`));
            const candidates: Array<{ x: number; y: number; dist: number }> = [];
            const occupied = new Set<string>();
            for (const entity of mapData.entities) occupied.add(`${entity.x},${entity.y}`);
            occupied.add(`${mapData.playerStart.x},${mapData.playerStart.y}`);
            occupied.add(`${mapData.stairsPos.x},${mapData.stairsPos.y}`);

            for (let y = 0; y < mapData.height; y++) {
                for (let x = 0; x < mapData.width; x++) {
                    if (mapData.grid[y][x] !== CellType.FLOOR) continue;
                    if (occupied.has(`${x},${y}`)) continue;
                    if (pathSet.has(`${x},${y}`)) continue;
                    if (dist[y][x] < 10) continue;

                    // 与已有门曼哈顿距离 ≥ 8
                    const tooClose = allPortalPositions.some(ap =>
                        Math.abs(ap.x - x) + Math.abs(ap.y - y) < 8
                    );
                    if (tooClose) continue;

                    candidates.push({ x, y, dist: dist[y][x] });
                }
            }

            // 按距离排序后打散同距离的
            const shuffledCandidates = shuffle(candidates);
            shuffledCandidates.sort((a, b) => a.dist - b.dist);

            let branchPlaced = 0;
            for (const cand of shuffledCandidates) {
                if (branchPlaced >= remainingCount) break;

                // 再次检查间距（因为分支门之间也需要保持距离）
                const tooClose = allPortalPositions.some(ap =>
                    Math.abs(ap.x - cand.x) + Math.abs(ap.y - cand.y) < 8
                );
                if (tooClose) continue;

                // 找距离最近的主路径门
                let closestMainOrder = 0;
                let closestDist = Infinity;
                for (const mp of mainPathPortals) {
                    const d = Math.abs(mp.x - cand.x) + Math.abs(mp.y - cand.y);
                    if (d < closestDist) {
                        closestDist = d;
                        closestMainOrder = mp.portalOrder!;
                    }
                }

                mapData.grid[cand.y][cand.x] = CellType.DOOR;
                mapData.entities.push({
                    type: 'door',
                    x: cand.x,
                    y: cand.y,
                    portalOrder: -1, // 分支门标记为 -1
                    onMainPath: false,
                    isEndPortal: false,
                    teleportToMainOrder: closestMainOrder,
                });
                allPortalPositions.push(cand);
                branchPlaced++;
            }
        }
    }

    /** BFS 计算从起点到所有可达格子的距离 */
    private static bfsDistances(
        grid: number[][],
        size: number,
        startX: number,
        startY: number
    ): number[][] {
        const dist: number[][] = Array.from({ length: size }, () => new Array(size).fill(-1));
        const queue: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
        dist[startY][startX] = 0;

        while (queue.length > 0) {
            const cur = queue.shift()!;
            for (const d of DIRS) {
                const nx = cur.x + d.dx;
                const ny = cur.y + d.dy;
                if (nx >= 0 && nx < size && ny >= 0 && ny < size &&
                    grid[ny][nx] !== CellType.WALL && dist[ny][nx] === -1) {
                    dist[ny][nx] = dist[cur.y][cur.x] + 1;
                    queue.push({ x: nx, y: ny });
                }
            }
        }

        return dist;
    }

    /** 放置隐藏墙壁 */
    private static placeHiddenWalls(mapData: MapData, floor: number): void {
        const count = Math.min(floor, 3); // 最多3个
        let placed = 0;

        for (let y = 2; y < mapData.height - 2 && placed < count; y++) {
            for (let x = 2; x < mapData.width - 2 && placed < count; x++) {
                if (mapData.grid[y][x] !== CellType.WALL) continue;

                // 需要两侧有地板
                const hOpen = mapData.grid[y][x - 1] === CellType.FLOOR &&
                             mapData.grid[y][x + 1] === CellType.FLOOR;
                const vOpen = mapData.grid[y - 1][x] === CellType.FLOOR &&
                             mapData.grid[y + 1][x] === CellType.FLOOR;

                if ((hOpen || vOpen) && Math.random() < 0.1) {
                    mapData.grid[y][x] = CellType.HIDDEN;
                    mapData.entities.push({
                        type: 'hidden',
                        x,
                        y,
                        solved: false,
                    });
                    placed++;
                }
            }
        }
    }

    /** 放置地面拾取物 */
    private static placePickups(mapData: MapData, floor: number): void {
        const floors = MapGenerator.getEmptyFloors(mapData);
        const count = Math.min(randInt(1, 2 + Math.floor(floor / 2)), floors.length);

        const pickupTypes = ['hpPotion', 'redKey', 'teleportStone'];
        if (floor >= 3) pickupTypes.push('hpPotionL');

        for (let i = 0; i < count; i++) {
            const pos = floors[i];
            const pickupId = pickupTypes[randInt(0, pickupTypes.length - 1)];
            mapData.grid[pos.y][pos.x] = CellType.PICKUP;
            mapData.entities.push({
                type: 'pickup',
                x: pos.x,
                y: pos.y,
                pickupId,
                collected: false,
            });
        }
    }

    // ============================================================
    // 迷雾系统 - BFS 洪水填充
    // ============================================================

    /**
     * 更新迷雾：从玩家位置 BFS 扩散
     */
    public static updateFog(mapData: MapData, playerX: number, playerY: number, visionRange: number): void {
        const queue: Array<{ x: number; y: number; dist: number }> = [{ x: playerX, y: playerY, dist: 0 }];
        const visited = new Set<string>();
        visited.add(`${playerX},${playerY}`);

        mapData.fog[playerY][playerX] = false;
        mapData.visited[playerY][playerX] = true;

        while (queue.length > 0) {
            const cur = queue.shift()!;
            if (cur.dist >= visionRange) continue;

            for (const d of DIRS) {
                const nx = cur.x + d.dx;
                const ny = cur.y + d.dy;
                const key = `${nx},${ny}`;

                if (nx < 0 || nx >= mapData.width || ny < 0 || ny >= mapData.height) continue;
                if (visited.has(key)) continue;

                visited.add(key);
                mapData.fog[ny][nx] = false;
                mapData.visited[ny][nx] = true;

                const cell = mapData.grid[ny][nx];
                // 墙壁、怪物、Boss、商店、隐藏墙壁会阻挡视线，但自身可见
                const blocksVision = cell === CellType.WALL ||
                    cell === CellType.ENEMY ||
                    cell === CellType.BOSS ||
                    cell === CellType.SHOP ||
                    cell === CellType.HIDDEN;

                if (!blocksVision) {
                    queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
                }
            }
        }
    }

    /** 揭示全部地图（地图卷轴） */
    public static revealAll(mapData: MapData): void {
        for (let y = 0; y < mapData.height; y++) {
            for (let x = 0; x < mapData.width; x++) {
                mapData.fog[y][x] = false;
                mapData.visited[y][x] = true;
            }
        }
    }
}
