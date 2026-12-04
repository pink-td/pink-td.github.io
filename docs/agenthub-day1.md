---
title: AgentHub学习Day 1
date: 2026-12-04
description: 开始看AgentHub项目，学习项目架构、Skill设计、Flow机制，以及FastAPI依赖注入等知识点。
---

# AgentHub学习Day 1

今天（2026.12.04）开始看AgentHub这个项目，到现在上午快结束了，于是先做下上午总结，防止下午记不太清上午的感受。

刚来的时候把AgentHub clone到本地后，让Cherry Studio（发现可以使用DeepSeek V4.1 Flash 1017 Free 遂使用，但是下午额度就到了，我还以为是免费的，无奈换回慢慢的glm5）帮我总结了项目的【背景、需求、功能】。

于是Cherry Studio回复建议我先看项目文档，文档虽然体感AI味道很重，但认为依然会有收获，因此我看了CONTXT、plan、refactor_plan等几个它建议我看的markdown文件。

看完的很大感受和之前看imv一样，首先是业务上的生词比较有阻力，但没有对此滞留太久，基本是混眼熟便过，接着是技术上很多内容一大箩筐全塞过来了，看完其实也没记住什么东西，只是知道"哦，大概有这些，具体怎么样？不清楚。"不过起码有大致的印象了。

在接下来我决定去看项目整体架构是怎么样的，原本打算让Cherry Studio【读一遍项目代码，绘制一张架构图（非链式）】，但发现项目下有一幅架构图，感觉还不错。

![项目架构图](/images/agenthub-topology.png)

写到这里的时候，想起之前让coding agent去画架构图就是用我上面的提示词去画的，感觉确实不如这个清楚，于是去问了一下deepseek这个图是拿什么画的，它回答我是Archify，打算下午去试一下这个。

后来就开始看这个架构图，看完后的了解程度停留在【这是一个中台（我一直对这个概念有模糊感，我现在理解是中台是可供多前台复用的业务能力供给层，这层是就是相对前台的中台，一定要是多前台，如果是单前台就退化成普通的后端，在描述一种复用关系，而项目的后台是数据库这些东西），把一堆专业领域的agent整理到了一起，前端拿到用户query然后到这个中台做业务处理然后返回；前端请求过来后有两个主链路，一个post到 Room REST API，或者post到Single Chat SSE API，一个是在Room做多agent讨论，一个是直接进入单Agent链路，他们都会复用下一层的工具，并做一些持久化】。

具体链路内部在做什么，不清楚。

现在决定下午弄清楚先具体去看Agent单链路这块。

----

下午从routers里的chat.py开始去看单Agent链路的实现（因为glm5推荐我这么看，看半天还没见到agent的影子）。大致看到主要是两个接口，一个是get()，一个是chat()，get()是列出智能体列表，chat()是主要起调度作用，去选择flow，然后xx（因为还没看懂只能xxx了）。

这里，我问glm5【这个chat.py主要做了什么事】，它提到【if该skill只有一个flow…】，然后我就去看flow是什么东西，之前对skill的印象完全停留在一个agent的说明书，就是一个markdown文件，所以去看了这里skill的设计。

项目的skill（也有prompt_only的）分了skill.md，references和agents（里面包含一个openai.yaml文件），核心思想是skill+flow的设计，希望flow去做定义好的工作流，而不是仅根据skill自主做决策。

简单的skill设计是【用户query—>加载skill.md—>注入prompt—>调用LLM】

现在变成了【用户query—>去选择skill（这里好像是根据agent的name去选择的skill，不确定？）—>根据skill_name去找flow，执行flow，flow里来决定何时调用LLM】

具体细节待到后面再看，但是先吸收了这个思想，有学习到。

了解完毕这个就开始着手去看chat（）接口，代码有点太长，所以打算让glm5画个图梳理一下，顺便看下Archify的效果。

![chat请求时序图](/images/agenthub-chat-sequence.png)

它建议我画个时序图，我接受了，还别说画出来挺高级的，比以前乱画的好多了，但chat()这部分还没细看，原因在于它画的时候我看了一下前面的初始化那些东西。

```python
router = APIRouter(prefix="/api/v1", tags=["聊天"])
chat_service = ChatService(
    LLMClient(settings.llm_base_url, settings.llm_api_key),
    settings,
)
chat_session_service = ChatSessionService()

DatabaseSession = Annotated[Session, Depends(get_db_session)]
UserId = Annotated[str | None, Header(alias="X-User-Id")]

_FINAL_REWRITE_CONFIRMATIONS = {
    "确认改写",
    "确定改写",
    "开始改写",
    "按这个改",
}
```

以前没太关注过细节语法层面的东西，结果今天看了一下发现确实地基有点要倒了。

```python
router = APIRouter(prefix="/api/v1", tags=["聊天"])
```

APIRouter相当于子路由，到时候app.include_router(router)可以把多个router一起挂载到app。

```python
chat_service = ChatService(
    LLMClient(settings.llm_base_url, settings.llm_api_key),
    settings,
)
chat_session_service = ChatSessionService()
```

ChatService负责和LLM对话，生成回复；ChatSessionService负责维护会话，记录本次聊天属于谁，用的哪个agent，历史消息这些（没细看，仅了解到这里）。

然后我就去看这个LLMClient里面是怎么实现的，以前实现过简单的兼容OpenAi的clint，然后这里就想点进去看看有什么。

```python
def __init__(
        self,
        base_url: str,
        api_key: str,
        timeout: float = 120.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.timeout = timeout
        self.transport = transport
        self._client = httpx.AsyncClient(timeout=timeout, transport=transport)

    async def close(self) -> None:
        """关闭可跨请求复用的异步连接池。"""
        await self._client.aclose()
```

然后就看到了上面这一串（这个时候时序图还没生成好），里面有两行这个

```python
transport: httpx.AsyncBaseTransport | None = None
self._client = httpx.AsyncClient(timeout=timeout, transport=transport)
```

以前看到过httpx，但是从来没了解过这个，所以看不懂这两行是什么，AsyncBaseTransport也不知道是什么，所以也看不懂，也不理解transport是什么意思，我对这行的理解停留在【哦，默认值是None，字段名字叫transport，是一个httpx.AsyncBaseTransport类型或者None类型的，然后进入呆鹅状态】

然后我就去搜httpx是什么，是一个python的库，封装了https和http的协议，然后我看到有它和request的对比，但是我之前只了解request，于是我就去看这两个的区别，就看到一堆异步并发的东西，然后彷佛进入另一片地域了，我下午应该是看懂了一些的，但是现在好像什么都不记得了，我觉得这个零碎的接受这个不太行，我决定后面系统的学一下httpx和异步并发，遂加入待办。

然后我就先跳过这两行了，然后又去看了一下异步连接池，一番挣扎后遂决定一起系统学习。

跳过后，又回到看LLMClient的参数，里面有setting，里面是些配置信息，以前稍微看了下，但是今天感觉点进去看看应该花不了多少时间，于是看到了下面这一串

```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    llm_base_url: str = Field(
        default="https://api.openai.com/v1",
        validation_alias=AliasChoices("LLM_BASE_URL", "llm_base_url"),
    )
    ...
```

于是乎发现自己不知道SettingsConfigDict、Field和AliasChoices，对pydantic了解局限于知道这个是在做字段定义，Fastapi会自动审查，然后就去看了一些pydantic的东西，一番挣扎后，决定加入待办。

这个时候时序图生成好了，但是还有两行还没看完，就继续看。

```python
DatabaseSession = Annotated[Session, Depends(get_db_session)]
UserId = Annotated[str | None, Header(alias="X-User-Id")]
```

然后又看到两行我看不懂的语法，因此去了解了Depends依赖注入，Annotated的用法，alias是什么。

```python
from fastapi import FastAPI, Depends

app = FastAPI()

# 【公共函数】模拟获取数据库会话。所有接口都要用到它
def get_my_db():
    # 模拟打开数据库连接
    db_conn = "我是数据库连接对象"
    return db_conn

# 接口1：使用 Depends(get_my_db)
@app.get("/demo1")
def demo1(db = Depends(get_my_db)):
    # FastAPI自动调用 get_my_db()，把返回值赋值给变量 db
    return {"db内容": db}

# 接口2，同样也可以用，不用重复写获取db的代码
@app.get("/demo2")
def demo2(db = Depends(get_my_db)):
    return {"db": db, "note":"第二个接口也拿到数据库了"}
```

贴入豆包对depend和Annotated的解释，豆包是对的。

```python
from fastapi import FastAPI, Header, Depends
from typing import Annotated

app = FastAPI()

# 打包：真实类型是 str|None；附加规则是 Header读取X‑User‑Id
UserId = Annotated[str | None, Header(alias="X-User-Id")]

def get_my_db():
    return "模拟db连接"

# 打包：真实类型是字符串；附加规则 Depends依赖
DBConn = Annotated[str, Depends(get_my_db)]

# 现在接口参数就变得很短！
@app.get("/test")
def test_api(db: DBConn, uid: UserId):
    return {
        "db": db,
        "user_id": uid
    }
```

理解完以后又去回顾了一下fastapi的工作执行流程，然后准备回去看chat()了，看时间已经五点半了，时间偷偷溜走了，没把握住，有点坏了，想起这个blog还没写（悲，遂来写这个blog。

-------

截止今日的待办todo：

1.系统的学一下httpx和异步并发，异步连接池

2.学习pydantic

3.继续看chat()，争取下一次能见到agent的影子。