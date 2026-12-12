/**
 * 播放器路由接管约定
 *
 * 飞牛影视的所有播放入口（卡片遮罩、详情页播放按钮、选集按钮、菜单项等）
 * 最终都会跳转到播放器路由 `<basename>/video/<guid>`。
 * 主进程把守卫脚本注入页面主世界，拦截这类跳转并同步询问 preload；
 * preload 决定接管后通过 `preventDefault()` 阻止跳转，再交给 MPV 播放。
 *
 * 主世界与 preload 处于隔离上下文，自定义事件的 `detail` 不保证跨上下文可读，
 * 因此跳转地址通过 DOM 属性传递、结论通过可取消事件传递，二者都是跨上下文可靠的。
 */

/** 主世界守卫派发、preload 监听的可取消事件名 */
export const PLAYER_ROUTE_EVENT = 'fntv:player-route';

/** 主世界守卫在派发事件期间写入 `<html>` 的待跳转地址 */
export const PLAYER_ROUTE_ATTRIBUTE = 'data-fntv-player-route';

/** 播放器路由的路径片段 */
export const PLAYER_ROUTE_SEGMENT = 'video';
