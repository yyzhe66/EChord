# 易弦 EChord 2.8.2 · 个人音乐库与歌单管理平台

本地音乐库、同步歌词与歌单管理。支持按歌名匹配 LRC、拖动调整队列、五段均衡器和交叉淡化。

**从 GitHub 获取源码**　仓库不附带 JAR。首次运行请安装 JDK 21 和 Maven 3.9，按下方步骤配置 SQL Server，并在启动前构建应用。

```powershell
git clone https://github.com/yyzhe66/EChord.git
Set-Location EChord
mvn package
```

[功能图](docs/功能图.png) · [数据模型](docs/ER.png) · [UML 类图](docs/UML.png) · [演示流程](docs/现场评测.md)

## 在已有环境启动

升级后需重新登录。升级时检查 permissions.sql 末尾的密码列、流派名称更新和流派删除权限。应用直接授权 echord_app，无需加入数据库读写角色。网页 ADMIN 与 USER 由 users.role 区分。

解压到可写目录。进入含 pom.xml 的 EChord 文件夹。要求 Windows 10/11、JDK 21、本机 SQL Server 2017 或以上版本、Edge 或 Chrome。仅课程 ZIP 附带预编译 JAR，可直接启动。GitHub 源码需先构建。初次安装先完成下一节。

```powershell
java -version
powershell -NoProfile -ExecutionPolicy Bypass -File .\Start-EChord.ps1
```

在本机输入 SQL 登录名 echord_app 的密码。浏览器访问 http://127.0.0.1:18774/home ，点击登录/注册。网页账号与数据库账号独立。请使用自己的用户名注册，密码至少 8 个字符，UTF-8 编码不超过 72 字节。停止服务按 Ctrl+C。若端口被占用，可在启动命令末尾加 -Port 18775 并同步修改网址。端口变化会切换浏览器存储空间。

## 新电脑首次安装

1. 安装 JDK 21，将 java 加入 PATH。安装 SQL Server 数据库引擎及 SSMS，启用混合身份验证，启用 TCP/IP，设置本机固定端口 1433 后重启数据库服务。应用仅监听回环地址，无需开放外网端口。
2. 在 SSMS 用管理员连接，依次执行 database 内的 01、02、03、04、05、09 文件。其中 05 写入常用流派，已有数据库也可单独执行。已有同构 EChord 数据库跳过初始化。不要导入其他课程测试数据。
3. 在 SSMS 的安全性→登录名中新建 SQL 登录名 echord_app，设置独立强密码，保留 public 服务器角色。依次执行源码根目录的 fresh-app.sql、permissions.sql 和 music-permissions.sql。脚本为应用授予业务访问权限。应用不需要管理员登录。
4. 按上一节启动并注册。进入曲库，导入 demo/Dawn.wav，歌名保留 Dawn，歌手可填易弦。再导入同名 Dawn.lrc。演示音频随包附带，其他歌曲需自行导入。storage 由程序管理，迁移时应同时备份媒体和库。发行包不带私人曲库、密码或用户记录。
5. 管理功能仅供 ADMIN。空白演示环境如需展示，先注册独立测试用户 demo_admin，确认身份后由数据库所有者执行以下语句，退出再登录。结束后将角色恢复为 USER。不要对陌生账号操作。

```sql
USE EChord;
UPDATE dbo.users SET role='ADMIN' WHERE username='demo_admin' AND role='USER';
-- 演示结束后单独执行恢复语句
-- UPDATE dbo.users SET role='USER' WHERE username='demo_admin' AND role='ADMIN';
```

可选功能：启动前在 PowerShell 设置 $env:ECHORD_MUSICBEE 为只读外部媒体目录的绝对路径。扫描仅建立引用，演示删除使用临时测试文件。

## 使用说明

管理员可在后台查看全站歌曲、账号和有效播放总数，新增、改名或删除未使用的流派。改名会影响全站使用该流派的歌曲，界面会先提示受影响的数量。最近播放显示本人累计次数，热门排行使用全站窗口统计。

- 左侧选择曲库、歌单、收藏和最近播放。右键歌曲或点三点菜单可插队、追加或编辑。歌单顺序写入数据库，临时队列的移动不改原歌单。
- 点击封面或音量右侧上箭头展开歌词，下箭头收起。L 切换歌词，Q 查看队列。点歌词跳转，通过齿轮调整显示。音效按钮左侧的心形可收藏或取消收藏正在播放的歌曲。音效按钮提供 EQ 和预载衔接，实际间隙取决于编码和设备。
- 同名不同录音允许共存。文件哈希重复会被拒绝。同名歌词遇到多个可编辑候选时请核对歌手和专辑。音频支持 MP3、WAV，单文件最多 50 MB。歌词使用 UTF-8 LRC，文件名应与保存的歌名一致。
- 昵称和密码哈希保存在数据库。头像、简介、代表歌曲、主题和音效按账号保存在本机浏览器。上一首直接切歌，分页控件位于列表末尾。搜索记录、队列、曲库自定义顺序留在浏览器。个人资料中修改密码后所有设备需重新登录。曲库每页显示 50 首，搜索和队列仍使用完整曲目列表。
- 登录失败先确认 1433 端口和数据库凭据，网页密码错误请确认用户名。侧栏空白时检查页面及脚本版本，按 Ctrl+F5。缺文件时确认工作目录及媒体路径。

## 构建与验证

技术栈为 Spring Boot 3.5.16、Spring MVC、Thymeleaf、JdbcTemplate 和 SQL Server。开发需 Maven 3.9，首次构建联网下载依赖。Node.js 24 用于前端测试。Maven 使用独立 H2 内存库。先停止运行中的 JAR 再构建。

```powershell
mvn package
Get-ChildItem .\src\test\js\*.cjs | ForEach-Object { node $_.FullName }
```

可选浏览器回归需本机安装 Chrome 和 Playwright，运行 node src/test/browser/library.cjs。脚本拦截网络请求，使用模拟曲库及内置音频。

源码入口 src/main/java/com/echord/EChordApplication.java。页面在 src/main/resources/templates，前端逻辑在 static/js，测试在 src/test。启动脚本优先选择 target 内的同版本 JAR。演示流程和检查清单见 docs/现场评测.md。

## UML 类图

```mermaid
classDiagram
direction TB
class HandlerInterceptor { <<interface>> }
class PasswordEncoder { <<interface>> }
class SongInfo {
  <<record>>
  +title()
  +artist()
  +album()
  +genre()
  +seconds()
}
class User {
  -Integer userId
  -String username
  -String passwordHash
  +getRole()
  +getStatus()
}
class MusicService {
  +upload()
  +genre()
  +attach()
  +erase()
  +scan()
}
class CollectionService {
  +action()
}
class PlaybackService {
  +listen()
  +chart()
}
class Lyrics {
  +parse()
}
class UserService {
  +register()
  +login()
  +changePassword()
  +findById()
}
class AuthController {
  +login()
  +register()
  +logout()
}
class HomeController {
  +home()
}
class ProfileController {
  +change()
}
class MusicController {
  +library()
  +genre()
  +audio()
  +action()
  +listen()
}
EChordApplication ..> WebConfig
WebConfig --> LoginInterceptor
HandlerInterceptor <|.. LoginInterceptor
LoginInterceptor --> UserService
AuthController --> UserService
HomeController ..> HttpSession
PasswordConfig ..> PasswordEncoder
UserService --> PasswordEncoder
UserService --> UserRepository
UserRepository ..> User
UserService ..> User
ProfileController --> UserService
MusicController --> MusicService
MusicController --> CollectionService
MusicController --> PlaybackService
MusicService --> SongRepository
MusicService --> MediaFiles
MusicService --> TransactionTemplate
MusicService ..> SongInfo
MusicService ..> Lyrics
MediaFiles ..> SongInfo
Lyrics ..> Line
CollectionService --> CollectionRepository
PlaybackService --> PlaybackRepository
UserRepository --> JdbcTemplate
SongRepository --> JdbcTemplate
PlaybackRepository --> JdbcTemplate
CollectionRepository --> JdbcTemplate

```

## 保持登录

本机登录会话在 7 天无请求后失效，最长 30 天后需要重新登录。浏览器 Cookie 保存 30 天，正常停止及重新启动同一端口的 EChord 也可恢复会话。会话文件位于本机 `.echord-sessions/` 下，不应发布到 GitHub 或随源码分发。主动退出会销毁当前会话及 Cookie，停用账号仍会在受保护请求时生效。故障退出或清理浏览器站点数据后可能需要重新登录。
