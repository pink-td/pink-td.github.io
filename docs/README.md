# docs/ 目录说明

这是博客的内容目录。只需往里面放 `.md` 文件，构建脚本会自动将其转换为网页。

## 文章格式

每篇文章需要在开头添加 YAML front matter：

```markdown
---
title: 文章标题
date: 2024-12-01
description: 文章简介（可选）
---

正文内容...
```

### 必填字段

| 字段 | 说明 |
|------|------|
| `title` | 文章标题 |
| `date` | 发布日期，格式 `YYYY-MM-DD` |

### 可选字段

| 字段 | 说明 |
|------|------|
| `description` | 文章简介，用于 SEO 和列表预览 |

## 图片支持

### 方式一：本地图片（推荐）

1. 在 `docs/images/` 目录下放置图片文件
2. 在 Markdown 中引用：

```markdown
![图片描述](/images/your-image.png)
```

支持的图片格式：`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`, `.avif`, `.ico`

### 方式二：远程图片

直接使用完整 URL：

```markdown
![图片描述](https://example.com/image.png)
```

## 支持的 Markdown 功能

- 标题（H1-H6）
- 段落和换行
- **粗体**、*斜体*
- 无序列表、有序列表
- [链接](url)
- 图片 `![alt](url)`
- 代码块（带语法高亮）
- 表格
- 引用

## 示例文章

参考 `hello-world.md` 和 `llama-cpp-vllm-deployment.md`。

## 构建

运行 `npm run build` 后，文章会被生成到 `public/` 目录。

## 注意事项

- 文件名会作为 URL 路径，建议使用英文和连字符
- 修改文章后需要重新构建
- 不要使用特殊字符作为文件名