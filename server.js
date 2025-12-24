const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 9666;

// CORS 配置
app.use(cors({
    origin: '*', // 允许所有域名访问，生产环境建议指定具体域名
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: false // 如果需要发送 cookies，设置为 true
}));

// 中间件：解析 JSON 请求体
app.use(express.json());

// 静态文件服务中间件
// 将 public 目录作为静态文件根目录
app.use(express.static('public'));

// API 路由：获取目录文件列表
app.get('/api/list', (req, res) => {
    try {
        const { dir } = req.query;
        
        if (!dir) {
            return res.status(400).json({
                success: false,
                message: '缺少 dir 参数'
            });
        }

        // 安全检查：确保路径在允许的目录内
        const baseDir = path.resolve('public');
        const targetDir = path.resolve(baseDir, dir);
        
        // 检查目标路径是否在基础目录内（防止目录遍历攻击）
        if (!targetDir.startsWith(baseDir)) {
            return res.status(403).json({
                success: false,
                message: '访问被拒绝：路径超出允许范围'
            });
        }

        // 检查目录是否存在
        if (!fs.existsSync(targetDir)) {
            return res.status(404).json({
                success: false,
                message: '目录不存在'
            });
        }

        // 检查是否为目录
        const stat = fs.statSync(targetDir);
        if (!stat.isDirectory()) {
            return res.status(400).json({
                success: false,
                message: '指定路径不是目录'
            });
        }

        // 读取目录内容
        const files = fs.readdirSync(targetDir);
        
        // 只过滤出后缀为 .js 的文件
        const jsFiles = files.filter(file => file.endsWith('.js'));
        
        let fileTable = jsFiles.reduce((acc, fileName) => {
            acc[fileName] = true; // 值可以是任意内容（true、1、自定义值等）
            return acc;
        }, {});
    
        const fileList = jsFiles.map(file => {
            const filePath = path.join(targetDir, file);
            try {
                // 使用 statSync 跟随符号链接
                const fileStat = fs.statSync(filePath);
                
                return {
                    name: file,
                    type: fileStat.isDirectory() ? 'directory' : 'file',
                    size: fileStat.size,
                    modified: fileStat.mtime,
                    path: path.relative(baseDir, filePath)
                };
            } catch (err) {
                // 如果符号链接指向的文件不存在，warning 一下继续处理
                console.warn(`警告: 无法访问文件 ${filePath} (可能是符号链接指向的文件不存在):`, err.message);
                return null;
            }
        }).filter(item => item !== null); // 移除 null 项

        // 按类型和名称排序：目录在前，文件在后
        fileList.sort((a, b) => {
            if (a.type !== b.type) {
                return a.type === 'directory' ? -1 : 1;
            }
            return a.name.localeCompare(b.name);
        });

        res.json({
            success: true,
            data: fileTable,
            // data: {
            //     directory: dir,
            //     files: fileList,
            //     count: fileList.length
            // }
        });

    } catch (error) {
        console.error('读取目录时出错:', error);
        res.status(500).json({
            success: false,
            message: '服务器内部错误',
            error: error.message
        });
    }
});

// 根路径重定向到 public 目录
app.get('/', (req, res) => {
    res.send(`assistant of live coding`);
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`服务器运行在 http://localhost:${PORT}`);
    console.log(`静态文件目录：./public`);
    console.log(`API 端点：http://localhost:${PORT}/api/list?dir=目录名`);
});

// 优雅关闭
process.on('SIGINT', () => {
    console.log('\n正在关闭服务器...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n正在关闭服务器...');
    process.exit(0);
});
