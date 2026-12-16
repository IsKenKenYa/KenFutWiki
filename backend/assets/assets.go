package assets

import "embed"

// Fonts 内嵌站点字体资源：官方未修改的 HarmonyOS Sans SC 源文件与许可协议原文。
// 随 API 镜像分发，对象存储未配置或暂不可用时由 API 直接输出，保证自部署开箱可用。
//
//go:embed fonts/harmonyos-sc
var Fonts embed.FS
