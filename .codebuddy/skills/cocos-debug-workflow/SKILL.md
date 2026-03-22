---
name: cocos-debug-workflow
description: Cocos Creator 项目调试排查流程。当用户要求预览项目、查看报错、排查运行时问题、查看编辑器日志时触发。涵盖启动预览、获取控制台/项目日志、定位错误、软重载场景等完整工作流。适用于用户提到"预览"、"报错"、"控制台"、"日志"、"debug"、"排查"等关键词时使用。
---

# Cocos Creator 调试排查工作流

## 前置条件

- Cocos Creator 编辑器已打开，cocos-mcp-server 插件已启用（`http://127.0.0.1:3000/mcp`）
- 预览默认端口 `7456`

## 标准排查流程

```
1. 检查预览 → curl -s http://localhost:7456/ -o /dev/null -w "%{http_code}"
2. 启动预览 → MCP: project_run_project(platform:"preview")，然后 open http://localhost:7456
3. 等待 3-5 秒
4. 查看日志 → 编辑器控制台用 MCP: debug_get_console_logs
             → 项目日志直接读文件: temp/logs/project.log
5. 定位源码 → search_content 在 assets/**/*.ts 中搜索错误关键词
6. 修复代码 → replace_in_file
7. 等待编辑器编译（2-3 秒）
8. 软重载 → MCP: sceneAdvanced_soft_reload_scene，等待 3-5 秒
9. 重新查看日志 → 确认错误已消失且无新增
```

## 日志获取

### 编辑器控制台日志（需 MCP）

MCP 工具 `debug_get_console_logs`，参数：
- `limit`: 条数
- `filter`: `"all"` / `"error"` / `"warn"` / `"log"`

### 项目日志（直接读文件，无需 MCP）

```
temp/logs/
├── project.log     # 运行时日志（最常用）
├── builder.log     # 构建日志
└── cocos-*.log     # 其他编辑器日志
```

用 `read_file` 读取，或 `tail`/`grep` 过滤：

```bash
tail -100 temp/logs/project.log
grep -iE "error|TypeError|ReferenceError" temp/logs/project.log | tail -30
```

## MCP 工具速查

| 工具 | 用途 |
|------|------|
| `project_run_project` | 启动预览，参数 `platform:"preview"` |
| `project_start_preview_server` / `stop` | 启动/停止预览服务器 |
| `debug_get_console_logs` | 编辑器控制台日志 |
| `debug_clear_console` | 清空控制台 |
| `debug_validate_scene` | 验证场景问题 |
| `debug_get_node_tree` | 调试节点树 |
| `debug_execute_script` | 在场景上下文执行 JS |
| `debug_get_editor_info` | 编辑器环境信息 |
| `broadcast_get_broadcast_log` | 广播消息日志 |
| `sceneAdvanced_soft_reload_scene` | 软重载场景 |

## 注意事项

- **编辑器控制台 vs 项目日志**：控制台日志（MCP）和 `temp/logs/project.log` 内容不同，排查时两个都要看。
- **日志时间戳**：对比修改前后时间戳确认新代码是否生效。
- **插件重载**：修改 `extensions/` 下的插件代码后需在编辑器扩展管理器中手动重载。
- **Sprite 与 Mask 冲突**：`Mask` 依赖 `Graphics`，与 `Sprite` 都继承 `UIRenderer`，不能在同一节点共存。
