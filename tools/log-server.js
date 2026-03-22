/**
 * 浏览器日志收集服务器
 * 接收游戏运行时的 console.log/warn/error，写入本地文件
 * 
 * 启动: node tools/log-server.js
 * 日志文件: temp/logs/browser.log
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 9999;
const LOG_DIR = path.join(__dirname, '..', 'temp', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'browser.log');

// 确保日志目录存在
if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
}

// 清空旧日志
fs.writeFileSync(LOG_FILE, `=== Browser Log Started at ${new Date().toLocaleString()} ===\n`);

const server = http.createServer((req, res) => {
    // CORS 支持
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    if (req.method === 'POST' && req.url === '/log') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { level, args, timestamp } = data;
                const time = new Date(timestamp).toLocaleTimeString();
                const prefix = level === 'error' ? '❌' : level === 'warn' ? '⚠️' : 'ℹ️';
                const line = `${time} [${level.toUpperCase().padEnd(5)}] ${prefix} ${args.join(' ')}\n`;
                
                // 写入文件
                fs.appendFileSync(LOG_FILE, line);
                // 终端实时打印
                const color = level === 'error' ? '\x1b[31m' : level === 'warn' ? '\x1b[33m' : '\x1b[36m';
                process.stdout.write(`${color}${line}\x1b[0m`);
            } catch (e) {
                // 忽略解析错误
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end('{"ok":true}');
        });
        return;
    }

    // 健康检查
    if (req.url === '/health') {
        res.writeHead(200);
        res.end('ok');
        return;
    }

    res.writeHead(404);
    res.end();
});

server.listen(PORT, () => {
    console.log(`\x1b[32m🎮 Browser Log Server started on http://127.0.0.1:${PORT}\x1b[0m`);
    console.log(`\x1b[90m   Log file: ${LOG_FILE}\x1b[0m`);
    console.log(`\x1b[90m   Waiting for browser logs...\x1b[0m\n`);
});
