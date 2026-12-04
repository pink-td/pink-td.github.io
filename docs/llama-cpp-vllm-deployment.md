---
title: llama.cpp 与 vLLM 部署学习过程
date: 2024-11-27
description: 记录在 Windows 上部署 llama.cpp 和 vLLM 的学习过程，包括 CUDA 安装、模型运行等。
---

# Today 的 llama.cpp 和 vLLM 部署学习过程

今天折腾本地模型，我最多干的事情是去问deepseek这个东西是干什么的。CUDA 是什么，GGUF 里面到底装了什么，为什么我下载解压以后只有三个 DLL，还有模型都训练好了，怎么每问一句还得让显卡重新算？

因为以前没怎么接触过这方面，所以很多概念都不是很清楚，卡住的地方也比较多。

最后在本地运行的是 **Windows 上的 llama.cpp + Qwen3.5-4B**，用的是我这台电脑上的 **RTX 5060，8 GB 显存**。vLLM 也做了选型和部署准备，这次先把 llama.cpp 跑起来，vLLM 留作下一轮实测。

## 项目背景

我的项目原来走第三方 API。后端把问题和对话历史放进 `messages`，发给模型服务，再把答案展示在终端里。项目还有个 `callback_memory` 工具，模型遇到依赖历史的问题时，可以让后端去 PostgreSQL 召回相关记忆。

我想保留原来的 API，同时加一个 llama.cpp 入口，按需要切换。做到最后才发现，项目接入这部分其实挺直观。llama.cpp 可以在本机提供 OpenAI 兼容接口，后端还是发 `messages`，只是请求地址换成了 `http://127.0.0.1:8080/v1`。这里的 `127.0.0.1` 就是本机，`8080` 是模型服务监听的端口。后端会在地址后面拼上 `/chat/completions`。

现在项目用 `config.toml` 选择入口。`third_party` 继续读原来的 `.env` 配置，`llamacpp` 则连本地服务。

## CUDA 安装

后面下载了 CUDA 包，解压出来只有三个 DLL。

GitHub Releases 里那行写的是 `Windows x64 (CUDA 13) - CUDA 13.5 DLLs`。我点了右边，下载解压，打开文件夹一看，三个 `.dll`，连个能执行的文件都没有。

原来这一行里有**两个下载链接**。左边是主程序，里面有 `llama-server.exe`，右边是它需要的 CUDA 运行库。下载对应的两个 ZIP，把运行库放到 `llama-server.exe` 同一目录，才算把程序备齐。

现在大概了解，RTX 5060 是实际干活的硬件，CUDA 是 NVIDIA 提供的软件接口和工具，llama.cpp 通过它安排显卡做模型计算。

## 启动模型服务

装好之后，我先跑了：

```powershell
.\llama-server.exe --list-devices
```

这条命令列完显卡就会退回提示符。之后真正启动模型服务，窗口才会一直开着等请求。

## 遇到的问题

也有遇到过于依赖agent经常下载失败的情况，建议手动下载验证。