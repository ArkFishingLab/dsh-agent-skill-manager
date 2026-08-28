# dsh-agent-skill-manager

> Agent & Skill 管理 UI 插件 for [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness)

在 Web **设置 → Agent & Skill** 页里：

- **Agent 预设**：列出所有 agent preset（id / name / path），支持复制预设、删除预设。
- **Skills**：列出当前会话可见的 skill（name / description）。

Host half 通过 Package-private RPC 调用 `agentPresets` / `skills` 两个 Cordis Service，只把叶子标量字段回传给浏览器；Client half 注册一个 `settings.section`。

## 状态

社区插件，非官方包。MVP：只读列表 + 预设复制/删除。Skill 的「导入新 skill」尚未实现（参考 `dsh-skills-manager` 的私有库思路后续补）。

## 仓库结构

```
dsh-agent-skill-manager/
├── package.json          # 含 dsh.client / dsh.plugin manifest
├── tsconfig.json
├── tsdown.config.ts
├── src/
│   ├── index.ts          # Host half：RPC handlers
│   └── client/
│       └── index.ts     # Client half：settings.section UI
└── README.md
```

## 开发

此插件需在 DSH 源码 workspace 内开发（peerDependencies 指向 `@deepseek-ai/*` workspace 包）。

```sh
# 在 deepseek-harness checkout 根目录
pnpm install
pnpm --filter dsh-agent-skill-manager build      # 产出 lib/
pnpm --filter dsh-agent-skill-manager watch      # 开发热构建
```

## 本地安装到 profile（开发期）

把 checkout 作为本地 patch 叠加到 web profile：

```sh
# 在 DSH checkout
dsh web --patch ./cordis.dev.yml
```

`cordis.dev.yml` 示例：

```yaml
- insert:
    - id: agent-skill-manager
      name: dsh-agent-skill-manager
```

## 发布到 npm（供 `dsh plugin add` 安装）

```sh
pnpm --filter dsh-agent-skill-manager build
pnpm --filter dsh-agent-skill-manager pack      # 产出 tgz
npm publish                                     # 或 Trusted Publishing
```

发布后在目标机器：

```sh
dsh plugin --profile web add dsh-agent-skill-manager
dsh --profile web
```

打开 **设置 → Agent & Skill**。

## 从 GitHub 安装

```sh
dsh plugin --profile web add "github:YOUR_USERNAME/dsh-agent-skill-manager#main"
```

> Git 安装会跑 `prepare` 构建脚本，pnpm 10+ 需显式授权 build 脚本。发布的 npm 包 / tgz 已含 `lib/`，无需 install-time 构建。

## 行为与安全

- 删除预设会真实移除 `~/.dsh/.agent-presets/<id>/`，**不可恢复**，操作前会二次确认。
- RPC 仅返回标量字段，不序列化 live Service 对象。
- Web API 走 DSH 的 trusted-host 策略，不要把 Harness Web 暴露给不可信网络。

## License

MIT