/**
 * Client half of the Command Code quota panel.
 *
 * - `settings.section` "Command Code": the full page (credits, windows, period
 *   requests, plan tier, API key management).
 * - `shell.overlay` floating capsule: a draggable pill with live 5-hour / weekly
 *   meters; clicking it opens a compact popover near wherever it was dropped.
 *
 * Both halves read the Host's same-origin routes; the API key never reaches the
 * browser (only its status).
 */
window.__ModuleLoader__.load({
  id: '@yumiku/dsh-commandcode-quota',
  factory(require) {
    const React = require('react')
    // Host-provided like `react`; older hosts that do not expose it keep the
    // inline render (still functional, just trapped in the shell layer).
    let ReactDOM = null
    try {
      ReactDOM = require('react-dom')
    } catch {
      ReactDOM = null
    }
    const h = React.createElement
    // The host's `shell.overlay` layer is itself `position:absolute; z-index:20`
    // (see dsh-client-ui-layout AppFrame.module.css), so anything rendered inside
    // it is trapped in that stacking context: a larger inner z-index cannot rise
    // above dropdowns, dialogs or toasts. The floating capsule is portaled to
    // `document.body` instead, and these values sit above the app's own layers
    // (its highest are ~1250) but below the desktop shell's modal card layer
    // (2147483646) so a full-screen dialog can still cover the pill.
    const Z_FLOAT = 2147483000
    const Z_BACKDROP = Z_FLOAT - 1
    const Z_POP = Z_FLOAT + 1

    const NS = 'commandcode-quota'
    const REPORT = '/dsh-commandcode/api/report'
    const KEY = '/dsh-commandcode/api/key'
    const STUDIO = 'https://commandcode.ai/usage'
    const REPO = 'https://github.com/miko-cn/dsh-commandcode-quota'
    // Official Command Code symbol (white mark on the black tile), 160px, inlined
    // so the client bundle needs no asset route.
    const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAACgCAYAAACLz2ctAAAACXBIWXMAACE4AAAhOAFFljFgAAAaSklEQVR42u2dZ7AURbTHMWdFMYGR5BdFxYhKssyKOWBATIiKocrCWJTZMmf9YJVlQgVFwDJgwpwToliAWRRFFLOiGOfVb97733e2d3Z27t2e3Vlub9WphXvvTJ8+/e/u06dP6NChQ4coUKAG0V8dghACBQAGCgAMFCgAMFAAYKBAAYCBAgADBQoADBQAGChQAGCgAMBAgQIAAwUABgoUABgoALA90SKLLNImCrJbyAHIIC+66KIxLbbYYq0mPQvlAaS0d9q2a+G9yYHeHABMGqSwwpQCPQmgAYAeBFoJaPx8pZVWitZff/1o4403jvr27RsNGjQoGjp0aHTKKadEo0aNii699NLohhtuiG655Zbo7rvvju6///7owQcfjB577LHoqaeeip555pno+eefj1588cXopZdeil5++eXo1Vdfjem1115roTfeeKNNZN+h99IGbdEmbcMDvMATvMHjXXfdFfMM7/SBvpx88slx3/bcc8+4r5tssknc9xVXXDFVRgWfsMUCYNLMRXBrrbVW1L9//2jYsGHR1VdfHT300EPRlClTok8//TT64Ycfor///jtqb59//vkn7jsyQBbIBNkce+yxsayQmQs67SQBgAmz1P5sjTXWiPbZZ5/o+uuvj1eS7777LtOAtBf6999/U2Xx33//xTJDdtddd10sy9VXX71F3prsBVgVGwtAK4Tlllsu2m+//eItaN68eWVCReisdEmDAen//I1LSX8vYrAaSS4/lte0viT9fRpAkSmyRcbI2h7i2h0A7VbQsWPH6LTTTos+/vjjltmrFU0Ct8LWz/R34fO/MkMmf/31V0V5Wdl+9NFH0ciRI2PZazwaBMT6A1Ad5Rudbvbs2SVCtALUrE/bdn/99dfos88+i956661o8uTJ8Sy/7bbbWhT4c845Jwb4SSedFOtHRxxxRHTooYdGBx54YLTvvvvGSv0ee+wR7bbbbtEuu+wS7bzzztGOO+4Y7bDDDjFtv/32NZHewzt5N23Q1u677x63DQ/wAk/wBo/wCs/wroMUfRo/fnzcR/o6a9asuO9p27EAaOVpJy+yP/roo1vGpAH6YX0BuPjii8ff3bp1iwUp4ElI+rdmrBUkAn/kkUdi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'
    const STYLE_ID = 'dcq-style'
    const POS_KEY = 'dcq.capsule.position'
    const HIDDEN_KEY = 'dcq.capsule.hidden'
    const MINI_KEY = 'dcq.capsule.mini'
    // Edge docking: released within EDGE_SNAP px of the left, right or bottom
    // edge the capsule snaps there; once it is docked it slips out of the way
    // (leaving an EDGE_PEEK px sliver) and slides back while hovered. The top
    // edge is deliberately not a dock target.
    const DOCK_KEY = 'dcq.capsule.dock'
    const EDGE_SNAP = 16
    const EDGE_PEEK = 10
    const HIDE_AFTER_DROP = 800
    const HIDE_AFTER_LEAVE = 400
    // The popover's mini-capsule tip is a one-time pointer: dismissing it is
    // permanent, so a user who already knows about mini mode stops seeing it.
    const TIP_KEY = 'dcq.miniTip.dismissed'
    const PLAN_KEY = 'dcq.plan.override'
    // Background refresh of the floating capsule. Minutes, clamped so the
    // upstream 4-request round is never hammered harder than once a minute.
    const REFRESH_KEY = 'dcq.capsule.refreshMs'
    const REFRESH_MIN = 60000
    const REFRESH_MAX = 600000
    const REFRESH_DEFAULT = 300000
    function clampRefresh(ms) {
      const value = Number(ms)
      if (!Number.isFinite(value)) return REFRESH_DEFAULT
      const minutes = Math.round(value / 60000)
      return Math.min(REFRESH_MAX, Math.max(REFRESH_MIN, minutes * 60000))
    }

    const zh = {
      button: 'Command Code',
      title: 'Command Code',
      credit: '套餐额度',
      usedOf: '已用',
      renew: '续费',
      windows: '用量窗口',
      fiveHour: '5 小时',
      weekly: '每周',
      windowReset: '重置',
      leftPrefix: '还剩',
      leftSuffix: '',
      dayUnit: '天',
      hourUnit: '小时',
      minuteUnit: '分',
      periodEnded: '已到期',
      shortLoading: '载入中…',
      shortError: '读取失败',
      noWindows: '按量计费套餐，没有 5 小时 / 每周窗口限制',
      period: '本期请求',
      requests: '请求',
      success: '成功率',
      cost: '花费',
      tokens: '输入 / 输出',
      plan: '套餐档位',
      planAuto: '按订阅自动识别',
      planOverride: '手动指定',
      planCaps: '窗口上限',
      planTier: '档位',
      extraCredits: '额外额度',
      studio: '在 Studio 打开',
      refresh: '刷新',
      refreshing: '刷新中…',
      updated: '更新于',
      justNow: '刚刚',
      secondsAgo: '秒前',
      minutesAgo: '分钟前',
      hoursAgo: '小时前',
      daysAgo: '天前',
      loading: '正在读取 Command Code 数据…',
      error: '读取失败',
      noKey: '没有找到 Command Code API key。请在下方填写，或运行 cmd login 登录一次。',
      retry: '重试',
      close: '关闭',
      drag: '拖动可移动，点击展开',
      apiKey: 'API key',
      apiKeyHint: '密钥只保存在 DSH 的凭据库里，不会写进配置文件，也不会发给浏览器。留空则沿用 cmd CLI / 环境变量 / DSH 凭据里的 key。',
      apiKeyPlaceholder: '粘贴 Command Code API key（user_… 或 cmd login 生成）',
      apiKeySave: '保存',
      apiKeyClear: '清除',
      apiKeySaved: '已保存',
      apiKeyCleared: '已清除',
      apiKeyConfigured: '已配置',
      apiKeyMissing: '未配置',
      apiKeySource: '来源',
      srcFile: 'DSH 凭据库',
      srcEnv: '环境变量',
      srcConfig: '插件配置',
      srcCli: 'cmd CLI 登录',
      apiKeyWritable: '可在此处修改',
      apiKeyReadonly: '来自只读来源',
      widget: '浮窗',
      widgetShow: '显示桌面浮窗',
      widgetHint: '关闭后可通过此设置重新打开',
      widgetRefresh: '自动刷新间隔',
      refreshUnit: '分钟',
      refreshHint: '浮窗后台多久拉一次数据，改完立即生效',
      widgetMini: '紧凑胶囊',
      widgetMiniHint: '只留图标和 5 小时 / 每周两条进度条，不显示标签和百分比',
      badgeNew: 'NEW',
      miniTip: '迷你胶囊：在 设置 → 浮窗 中开启',
      collapsed: '收起',
      expand: '展开',
      starTitle: '喜欢这个插件？',
      starBody: '开源在 GitHub，点个 Star 支持一下。',
      starCta: '在 GitHub 上 Star',
      autoRefresh: '本页每分钟自动刷新',
      periodRange: '本期',
      creditsUnit: 'credits',
      keyPromptTitle: '还没配置 Command Code API key',
      keyPromptHint: '粘贴一个 Command Code API key，保存后立即开始取数；key 只存进 DSH 凭据库。',
      keyPromptWhere: '也可以到 设置 → Command Code 里填写或更换。',
      timeProgress: '时间进度',
    }
    const en = {
      button: 'Command Code',
      title: 'Command Code',
      credit: 'Plan credits',
      usedOf: 'used',
      renew: 'renews',
      windows: 'Usage windows',
      fiveHour: '5-hour',
      weekly: 'Weekly',
      windowReset: 'resets',
      leftPrefix: '',
      leftSuffix: ' left',
      dayUnit: 'd',
      hourUnit: 'h',
      minuteUnit: 'm',
      periodEnded: 'ended',
      shortLoading: 'loading…',
      shortError: 'load failed',
      noWindows: 'Pay-as-you-go plan: no 5-hour or weekly windows',
      period: 'Requests this period',
      requests: 'requests',
      success: 'success',
      cost: 'cost',
      tokens: 'in / out',
      plan: 'Plan tier',
      planAuto: 'detected from subscription',
      planOverride: 'manual',
      planCaps: 'window caps',
      planTier: 'tier',
      extraCredits: 'Extra credits',
      studio: 'Open Studio',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      updated: 'updated',
      justNow: 'just now',
      secondsAgo: 's ago',
      minutesAgo: 'min ago',
      hoursAgo: 'h ago',
      daysAgo: 'd ago',
      loading: 'Reading Command Code data…',
      error: 'Could not load',
      noKey: 'No Command Code API key found. Enter one below, or sign in once with the cmd CLI.',
      retry: 'Retry',
      close: 'Close',
      drag: 'Drag to move, click to expand',
      apiKey: 'API key',
      apiKeyHint: 'The key is stored in the DSH credential store — never in configuration, never sent to the browser. Leave blank to keep using the cmd CLI / environment / DSH credential key.',
      apiKeyPlaceholder: 'Paste a Command Code API key (user_… or one from cmd login)',
      apiKeySave: 'Save',
      apiKeyClear: 'Clear',
      apiKeySaved: 'Saved',
      apiKeyCleared: 'Cleared',
      apiKeyConfigured: 'configured',
      apiKeyMissing: 'not configured',
      apiKeySource: 'source',
      srcFile: 'DSH credential store',
      srcEnv: 'environment variable',
      srcConfig: 'plugin config',
      srcCli: 'cmd CLI login',
      apiKeyWritable: 'editable here',
      apiKeyReadonly: 'read-only source',
      widget: 'Floating widget',
      widgetShow: 'Show the floating widget',
      widgetHint: 'Turn it back on from this setting',
      widgetRefresh: 'Refresh interval',
      refreshUnit: 'min',
      refreshHint: 'How often the widget fetches in the background; applies immediately',
      widgetMini: 'Compact capsule',
      widgetMiniHint: 'Just the icon and the 5-hour and weekly bars, without labels or percentages',
      badgeNew: 'NEW',
      miniTip: 'Mini capsule: turn it on under Settings → floating widget',
      collapsed: 'Collapse',
      expand: 'Expand',
      autoRefresh: 'This page refreshes every minute',
      periodRange: 'Cycle',
      creditsUnit: 'credits',
      keyPromptTitle: 'No Command Code API key yet',
      keyPromptHint: 'Paste a Command Code API key — saving starts the fetch right away. The key stays in the DSH credential store.',
      keyPromptWhere: 'You can also fill it in under Settings → Command Code.',
      timeProgress: 'time',
      starTitle: 'Enjoying this plugin?',
      starBody: 'It is open source on GitHub — a star helps a lot.',
      starCta: 'Star on GitHub',
    }

    function fallbackT(key) {
      return zh[key] ?? en[key] ?? key
    }

    const CSS = `
      .dcq-page{max-width:760px;margin:0 auto;padding:4px 4px 40px;display:flex;flex-direction:column;gap:12px;font-size:13px}
      .dcq-card{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;background:var(--dsw-alias-bg-layer-1)}
      .dcq-card-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
      .dcq-card-title{font-size:11px;font-weight:700;letter-spacing:.9px;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}
      .dcq-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 0;font-size:12.5px}
      .dcq-row-label{color:var(--dsw-alias-label-secondary);font-size:12px}
      .dcq-row-val{font-variant-numeric:tabular-nums;font-weight:600}
      .dcq-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
      .dcq-bigline{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
      .dcq-big{font-size:26px;font-weight:750;letter-spacing:-.5px;font-variant-numeric:tabular-nums}
      .dcq-big-unit{font-size:12px;color:var(--dsw-alias-label-secondary)}
      .dcq-bar{height:8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:visible;margin:8px 0 6px;position:relative}
      .dcq-bar-elapsed{position:absolute;top:0;bottom:0;left:0;border-radius:999px 0 0 999px;background:color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent);pointer-events:none}
      .dcq-bar-fill{position:relative;z-index:1;height:100%;border-radius:999px;transition:width .5s ease}
      .dcq-bar-time{position:absolute;z-index:2;top:-3px;bottom:-3px;width:3px;margin-left:-1.5px;border-radius:2px;
        background:var(--dsw-alias-state-business-primary);
        box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-state-business-primary) 50%, transparent);pointer-events:none}
      .dcq-bar-time[data-ahead="1"]{background:var(--dsw-alias-state-error-primary);
        box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, transparent)}
      .dcq-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
      .dcq-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
      .dcq-stat{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px 6px;text-align:center;background:var(--dsw-alias-bg-layer-1)}
      .dcq-stat-num{font-size:16px;font-weight:750;font-variant-numeric:tabular-nums;letter-spacing:-.3px}
      .dcq-stat-lbl{font-size:10px;color:var(--dsw-alias-label-secondary);margin-top:3px;letter-spacing:.4px}
      .dcq-chip{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.3px;
        color:var(--dsw-alias-brand-primary);border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}
      /* New-option badge: the mini capsule is easy to miss, so the floating card
         is now first on the page and carries a filled badge. */
      .dcq-new{padding:1px 7px;border-radius:999px;font-size:9.5px;font-weight:800;letter-spacing:.7px;line-height:1.5;
        background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
      .dcq-spot{margin-top:10px;padding:10px 12px;border-radius:12px;
        border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent);
        background:color-mix(in srgb, var(--dsw-alias-brand-primary) 7%, transparent)}
      /* The popover is a flex column with its own 9px gap, so the tip and the
         footer must not add margins of their own or the rhythm doubles. */
      .dcq-tip{display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:10px;
        border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);
        font-size:11px;line-height:1.45;color:var(--dsw-alias-label-secondary)}
      .dcq-tip b{color:var(--dsw-alias-label-primary);font-weight:700}
      .dcq-tip-text{flex:1;min-width:0}
      .dcq-tip-close{width:18px;height:18px;flex:none;margin:-2px -3px -2px 0;border:0;border-radius:6px;padding:0;
        background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font:inherit;font-size:11px;line-height:1}
      .dcq-tip-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
      .dcq-note{font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.55}
      .dcq-link{color:var(--dsw-alias-brand-primary);text-decoration:none;font-weight:600;font-size:12px}
      .dcq-link:hover{text-decoration:underline}
      .dcq-btn{padding:5px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
      .dcq-btn:hover{background:var(--dsw-alias-bg-layer-2)}
      .dcq-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-weight:600}
      .dcq-btn-primary:hover{filter:brightness(1.08);background:var(--dsw-alias-brand-primary)}
      .dcq-btn:disabled{opacity:.5;cursor:default}
      .dcq-input{flex:1;min-width:0;padding:7px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px}
      .dcq-input:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}
      .dcq-keyprompt{padding:10px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
      .dcq-keyprompt-title{font-weight:700;font-size:12.5px;margin-bottom:4px}
      .dcq-keyline{display:flex;gap:8px;align-items:center;margin-top:8px}
      .dcq-state{padding:30px 16px;text-align:center;font-size:12.5px;color:var(--dsw-alias-label-secondary);line-height:1.6}
      .dcq-err{color:var(--dsw-alias-state-error-primary)}
      .dcq-spin{width:16px;height:16px;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;margin:0 auto 8px;animation:dcq-spin .8s linear infinite}
      @keyframes dcq-spin{to{transform:rotate(360deg)}}
      /* ---- switch: DSH's own geometry (36x20 track, 16px thumb, 120ms slide)
         so this control reads as the same control as the rest of Settings ---- */
      .dcq-toggle{box-sizing:border-box;position:relative;flex:0 0 auto;width:36px;height:20px;padding:2px;border:0;border-radius:999px;
        corner-shape:round;background:var(--dsw-alias-border-l3);cursor:pointer;transition:background 120ms ease}
      .dcq-toggle[aria-checked="true"]{background:var(--dsw-alias-brand-primary)}
      .dcq-toggle:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
      .dcq-toggle-thumb{display:block;width:16px;height:16px;border-radius:50%;corner-shape:round;
        background:var(--dsw-alias-switch-thumb);transition:transform 120ms ease}
      .dcq-toggle[aria-checked="true"] .dcq-toggle-thumb{background:var(--dsw-alias-label-primary-foreground);transform:translateX(16px)}
      /* ---- slider: brand-filled track with a ringed thumb (native range,
         restyled so WebKit and Gecko both read as a designed control) ---- */
      .dcq-range{-webkit-appearance:none;appearance:none;width:100%;height:24px;margin:2px 0 0;background:transparent;cursor:pointer}
      .dcq-range::-webkit-slider-runnable-track{height:6px;border-radius:999px;
        background:linear-gradient(90deg,var(--dsw-alias-brand-primary) 0 var(--dcq-fill,50%),var(--dsw-alias-bg-layer-2) var(--dcq-fill,50%) 100%)}
      .dcq-range::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;margin-top:-5px;border-radius:50%;
        background:var(--dsw-alias-label-primary-foreground);border:2px solid var(--dsw-alias-brand-primary);
        box-shadow:0 1px 4px rgba(0,0,0,.3);transition:transform 120ms ease}
      .dcq-range:active::-webkit-slider-thumb{transform:scale(1.12)}
      .dcq-range::-moz-range-track{height:6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2)}
      .dcq-range::-moz-range-progress{height:6px;border-radius:999px;background:var(--dsw-alias-brand-primary)}
      .dcq-range::-moz-range-thumb{width:14px;height:14px;border-radius:50%;border:2px solid var(--dsw-alias-brand-primary);
        background:var(--dsw-alias-label-primary-foreground);box-shadow:0 1px 4px rgba(0,0,0,.3)}
      .dcq-range:focus-visible{outline:none}
      .dcq-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent)}
      .dcq-range:focus-visible::-moz-range-thumb{box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent)}
      .dcq-range-value{min-width:44px;justify-content:center;padding:1px 9px;border-radius:999px;font-size:11px;font-variant-numeric:tabular-nums;
        background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}
      .dcq-range-scale{display:flex;justify-content:space-between;margin-top:1px;font-size:10.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}

      /* ---- star card: one compact promo row at the top of the settings page ---- */
      .dcq-star{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;
        border:1px solid var(--dsw-alias-border-l1);
        background:linear-gradient(120deg, color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 62%)}
      .dcq-star-mark{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:10px;
        color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
      .dcq-star-main{flex:1;min-width:0}
      .dcq-star-title{font-weight:700;font-size:13px}
      .dcq-star-body{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:2px}
      .dcq-star-btn{display:inline-flex;align-items:center;gap:6px;flex:none;padding:8px 15px;border-radius:9px;
        background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);text-decoration:none;
        font-size:12px;font-weight:700;white-space:nowrap;
        box-shadow:0 3px 12px color-mix(in srgb, var(--dsw-alias-brand-primary) 38%, transparent)}
      .dcq-star-btn:hover{filter:brightness(1.08)}
      .dcq-star-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}

      /* ---- floating capsule: liquid-glass shell, logo + two progress rows ---- */
      .dcq-float{position:fixed;z-index:${Z_FLOAT};display:flex;align-items:center;gap:10px;padding:9px 14px 9px 10px;border-radius:16px;cursor:grab;
        background:var(--dsw-alias-bg-overlay);
        background:
          linear-gradient(152deg, rgba(255,255,255,.16), rgba(255,255,255,0) 44%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-bg-overlay) 44%, transparent);
        -webkit-backdrop-filter:blur(22px) saturate(200%) brightness(1.07) contrast(1.03);
        backdrop-filter:blur(22px) saturate(200%) brightness(1.07) contrast(1.03);
        border:1px solid rgba(255,255,255,.18);
        box-shadow:
          0 14px 36px rgba(0,0,0,.28),
          0 2px 6px rgba(0,0,0,.16),
          inset 0 1px 0 rgba(255,255,255,.32),
          inset 0 -1px 0 rgba(0,0,0,.24),
          inset 0 0 14px rgba(255,255,255,.05);
        color:var(--dsw-alias-label-primary);font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:10.5px;font-weight:600;touch-action:none;user-select:none}
      .dcq-float::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
        background:radial-gradient(120% 80% at 18% 0%, rgba(255,255,255,.22), rgba(255,255,255,0) 58%)}
      .dcq-float:active{cursor:grabbing}
      /* Edge docking: slide the pill out of the way, leave only an EDGE_PEEK
         sliver on the edge; hovering that sliver slides it back. While a drag
         is in progress the transition is off so the pill tracks the pointer. */
      .dcq-float{transition:transform .22s ease,opacity .22s ease}
      .dcq-float[data-dragging="1"]{transition:none}
      .dcq-float[data-edge="left"][data-edge-hidden="1"]{transform:translateX(calc(-100% + ${EDGE_PEEK}px))}
      .dcq-float[data-edge="right"][data-edge-hidden="1"]{transform:translateX(calc(100% - ${EDGE_PEEK}px))}
      .dcq-float[data-edge="bottom"][data-edge-hidden="1"]{transform:translateY(calc(100% - ${EDGE_PEEK}px))}
      .dcq-float[data-dragging="1"]{box-shadow:0 16px 40px rgba(0,0,0,.34), inset 0 1px 0 rgba(255,255,255,.32);opacity:.97}
      /* Threshold tint: amber from 70%, red from 90%, on the same glass shell. */
      .dcq-float[data-severity="warn"]{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 55%,transparent);
        background:linear-gradient(152deg, rgba(255,255,255,.16), rgba(255,255,255,0) 44%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-state-warn-primary) 26%, var(--dsw-alias-bg-overlay))}
      .dcq-float[data-severity="danger"]{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 60%,transparent);
        background:linear-gradient(152deg, rgba(255,255,255,.16), rgba(255,255,255,0) 44%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, var(--dsw-alias-bg-overlay))}
      .dcq-float[data-severity="warn"]::after{background:radial-gradient(120% 80% at 18% 0%, rgba(255,196,0,.18), rgba(255,255,255,0) 58%)}
      .dcq-float[data-severity="danger"]::after{background:radial-gradient(120% 80% at 18% 0%, rgba(242,85,90,.22), rgba(255,255,255,0) 58%)}
      .dcq-float[data-severity="warn"] .dcq-float-dot{background:var(--dsw-alias-state-warn-primary);box-shadow:0 0 8px color-mix(in srgb,var(--dsw-alias-state-warn-primary) 60%,transparent)}
      .dcq-float[data-severity="danger"] .dcq-float-dot{background:var(--dsw-alias-state-error-primary);box-shadow:0 0 8px color-mix(in srgb,var(--dsw-alias-state-error-primary) 65%,transparent)}
      .dcq-float-mark{width:26px;height:26px;display:grid;place-items:center;flex:none}
      .dcq-float-mark img{border-radius:7px;box-shadow:0 2px 6px rgba(0,0,0,.35)}
      .dcq-float-bars{display:flex;flex-direction:column;gap:6px;min-width:132px}
      .dcq-float-row{display:flex;align-items:center;gap:7px;line-height:1;font-variant-numeric:tabular-nums}
      .dcq-float-tag{width:18px;flex:none;color:var(--dsw-alias-label-secondary);font-size:9.5px;font-weight:700;letter-spacing:.3px;text-align:left}
      .dcq-float-track{position:relative;flex:1;height:7px;border-radius:999px;background:color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent);overflow:visible;box-shadow:inset 0 1px 1px rgba(0,0,0,.2)}
      .dcq-float-time{position:absolute;z-index:2;top:-2px;bottom:-2px;width:2px;margin-left:-1px;border-radius:1px;
        background:var(--dsw-alias-state-business-primary);pointer-events:none}
      .dcq-float-time[data-ahead="1"]{background:var(--dsw-alias-state-error-primary)}
      /* Compact capsule: no icon, no labels, no percentages — just the two
         window bars, a little shorter and narrower. */
      .dcq-float[data-mini="1"]{padding:7px 9px;border-radius:18px;gap:6px}
      /* Compact capsule keeps a small logo (≈0.56 of the pill height) and the
         severity dot; only the labels and percentages are gone. */
      .dcq-float[data-mini="1"] .dcq-float-mark{width:20px;height:20px}
      .dcq-float[data-mini="1"] .dcq-float-bars{min-width:0;gap:5px}
      /* Round caps on both ends of both rows. The floor keeps a 1-3% fill from
         collapsing into a square sliver: at 5px tall the cap needs ~6px. */
      .dcq-float[data-mini="1"] .dcq-float-track{flex:none;width:62px;height:5px;border-radius:999px}
      .dcq-float[data-mini="1"] .dcq-float-fill{border-radius:999px}
      /* The elapsed-time tick stays a thin line with its own 1.5px rounding. */
      .dcq-float[data-mini="1"] .dcq-float-time{top:-1px;bottom:-1px;width:3px;margin-left:-1.5px;border-radius:1.5px}
      .dcq-float-track.dcq-skel{position:relative;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
      .dcq-float-track.dcq-skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);
        background:linear-gradient(90deg, transparent, rgba(255,255,255,.24), transparent);animation:dcq-shimmer 1.2s ease-in-out infinite}
      @keyframes dcq-shimmer{to{transform:translateX(100%)}}
      .dcq-float-err{color:var(--dsw-alias-state-error-primary)}
      .dcq-float-fill{display:block;height:100%;border-radius:999px;transition:width .5s ease;box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent)}
      .dcq-float-pct{min-width:27px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:10px}
      .dcq-float-credit{font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
      .dcq-float-dot{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);flex:none;transition:opacity .2s;box-shadow:0 0 6px color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent)}
      .dcq-float-dot[data-loading="1"]{animation:dcq-pulse 1s ease-in-out infinite}
      @keyframes dcq-pulse{0%,100%{opacity:1}50%{opacity:.25}}

      /* ---- popover: deeper glass shell ---- */
      .dcq-pop{position:fixed;z-index:${Z_POP};width:320px;max-height:min(70vh,540px);overflow-y:auto;overflow-x:hidden;
        display:flex;flex-direction:column;gap:9px;
        background:var(--dsw-alias-bg-overlay);
        background:
          linear-gradient(150deg, rgba(255,255,255,.13), rgba(255,255,255,0) 34%, rgba(255,255,255,0) 70%, rgba(255,255,255,.05) 100%),
          color-mix(in srgb, var(--dsw-alias-bg-overlay) 62%, transparent);
        -webkit-backdrop-filter:blur(34px) saturate(210%) brightness(1.06) contrast(1.02);
        backdrop-filter:blur(34px) saturate(210%) brightness(1.06) contrast(1.02);
        color:var(--dsw-alias-label-primary);
        border:1px solid rgba(255,255,255,.14);
        border-radius:18px;
        box-shadow:
          0 30px 80px rgba(0,0,0,.38),
          0 4px 14px rgba(0,0,0,.22),
          inset 0 1px 0 rgba(255,255,255,.24),
          inset 0 -1px 0 rgba(0,0,0,.20);
        padding:12px 13px;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-size:13px}
      .dcq-pop::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
        background:radial-gradient(130% 70% at 14% 0%, rgba(255,255,255,.18), rgba(255,255,255,0) 60%)}
      .dcq-pop .dcq-card{background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 46%, transparent);
        border-color:rgba(255,255,255,.10)}
      .dcq-pop .dcq-stat{background:color-mix(in srgb, var(--dsw-alias-bg-layer-1) 34%, transparent);
        border-color:rgba(255,255,255,.08)}
      @supports not ((backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px))) {
        .dcq-float{background:var(--dsw-alias-bg-overlay)}
        .dcq-pop{background:var(--dsw-alias-bg-overlay)}
        .dcq-pop .dcq-card{background:var(--dsw-alias-bg-layer-1)}
        .dcq-pop .dcq-stat{background:var(--dsw-alias-bg-layer-1)}
      }
      .dcq-pop-head{display:flex;align-items:center;gap:8px}
      .dcq-pop-title{font-weight:700;font-size:13.5px}
      .dcq-pop-sub{font-size:11px;color:var(--dsw-alias-label-secondary)}
      .dcq-pop-spacer{flex:1}
      .dcq-pop .dcq-icon-btn{width:24px;height:24px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;display:grid;place-items:center;font-size:13px;line-height:1}
      .dcq-pop .dcq-icon-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
      .dcq-pop .dcq-card{padding:10px 11px;border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
      .dcq-pop .dcq-big{font-size:21px}
      .dcq-pop .dcq-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
      .dcq-pop .dcq-stat{padding:7px 4px}
      .dcq-pop .dcq-stat-num{font-size:14px}
      .dcq-pop-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--dsw-alias-label-secondary)}
      @media (prefers-reduced-motion: reduce){.dcq-bar-fill{transition:none}.dcq-spin{animation:none}}
    `

    // ---------- shared store ----------
    const store = {
      report: null,
      keyStatus: null,
      loading: false,
      refreshing: false,
      error: null,
      lastFetch: 0,
      popoverOpen: false,
      widgetHidden: false,
      miniCapsule: false,
      planOverride: '',
      position: null,
      capsuleRect: null,
      planSaving: false,
      keyMessage: '',
      listeners: new Set(),
      emit() {
        for (const listener of this.listeners) listener()
      },
      subscribe(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
      },
      set(patch) {
        Object.assign(this, patch)
        this.emit()
      },
    }

    function readLocal(key) {
      try {
        const raw = window.localStorage.getItem(key)
        return raw === null ? null : JSON.parse(raw)
      } catch {
        return null
      }
    }
    function writeLocal(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value))
      } catch {
        /* private mode */
      }
    }

    store.widgetHidden = readLocal(HIDDEN_KEY) === true
    store.miniCapsule = readLocal(MINI_KEY) === true
    store.miniTipDismissed = readLocal(TIP_KEY) === true
    store.position = readLocal(POS_KEY)
    store.dockEdge = readLocal(DOCK_KEY) || null
    store.edgeHidden = store.dockEdge ? true : false
    store.planOverride = readLocal(PLAN_KEY) || ''
    store.refreshMs = clampRefresh(readLocal(REFRESH_KEY) ?? REFRESH_DEFAULT)

    function useStore() {
      const [, force] = React.useState(0)
      React.useEffect(() => store.subscribe(() => force((tick) => tick + 1)), [])
      return store
    }

    function useNow(intervalMs) {
      const [now, setNow] = React.useState(() => Date.now())
      React.useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), intervalMs)
        return () => clearInterval(timer)
      }, [intervalMs])
      return now
    }

    async function loadReport(force) {
      store.set(force ? { refreshing: true, error: null } : { loading: store.report ? false : true, error: null })
      try {
        const params = new URLSearchParams()
        if (force) params.set('refresh', '1')
        if (store.planOverride) params.set('plan', store.planOverride)
        const query = params.toString()
        const response = await fetch(`${REPORT}${query ? `?${query}` : ''}`, {
          headers: { accept: 'application/json' },
          cache: 'no-store',
        })
        const body = await response.json().catch(() => null)
        if (!response.ok) throw new Error((body && body.error) || `HTTP ${response.status}`)
        if (!body || body.ok !== true) throw new Error(body && body.code === 'no-key' ? 'NO_KEY' : (body && body.error) || 'empty report')
        store.set({ report: body, error: null, lastFetch: Date.now(), loading: false, refreshing: false })
      } catch (error) {
        store.set({ error: error && error.message ? error.message : String(error), loading: false, refreshing: false })
      }
    }

    async function loadKeyStatus() {
      try {
        const response = await fetch(KEY, { headers: { accept: 'application/json' }, cache: 'no-store' })
        const body = await response.json().catch(() => null)
        if (response.ok && body && body.ok) store.set({ keyStatus: body })
      } catch {
        /* the report's no-key state already explains it */
      }
    }

    async function saveKey(value) {
      store.set({ keyMessage: '' })
      try {
        const response = await fetch(KEY, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ apiKey: value }),
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || !body?.ok) throw new Error((body && body.error) || `HTTP ${response.status}`)
        store.set({ keyStatus: body, keyMessage: 'saved' })
        await loadReport(true)
      } catch (error) {
        store.set({ keyMessage: `error:${error && error.message ? error.message : String(error)}` })
      }
    }

    async function clearKey() {
      store.set({ keyMessage: '' })
      try {
        const response = await fetch(KEY, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ clear: true }),
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || !body?.ok) throw new Error((body && body.error) || `HTTP ${response.status}`)
        store.set({ keyStatus: body, keyMessage: 'cleared' })
        await loadReport(true)
      } catch (error) {
        store.set({ keyMessage: `error:${error && error.message ? error.message : String(error)}` })
      }
    }

    function setPlanOverride(value) {
      store.set({ planOverride: value })
      writeLocal(PLAN_KEY, value)
      store.set({ planSaving: true })
      loadReport(true).finally(() => store.set({ planSaving: false }))
    }

    function togglePopover() {
      const open = !store.popoverOpen
      store.set({ popoverOpen: open })
      if (open) {
        loadReport(true)
        if (!store.keyStatus) loadKeyStatus()
      }
    }
    function closePopover() {
      store.set({ popoverOpen: false })
    }

    // ---------- formatting ----------
    function credits(value) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
      return Number.isInteger(value) ? String(value) : value.toFixed(2)
    }
    function money(value) {
      return typeof value === 'number' ? `$${value.toFixed(Math.abs(value) < 10 ? 2 : 1)}` : '—'
    }
    function compact(value) {
      if (typeof value !== 'number') return '—'
      if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`
      if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`
      if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`
      return String(Math.round(value))
    }
    function clock(ms) {
      const date = new Date(ms)
      if (Number.isNaN(date.getTime())) return '—'
      const now = new Date()
      const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
      const days = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000)
      if (days === 0) return time
      if (days === 1) return `+1 ${time}`
      return `${date.getMonth() + 1}/${date.getDate()} ${time}`
    }
    function shortDate(iso) {
      if (!iso) return null
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return null
      return `${date.getMonth() + 1}/${date.getDate()}`
    }
    function relative(ts, tr, now) {
      if (!ts) return ''
      const diff = Math.max(0, (now || Date.now()) - ts)
      if (diff < 5000) return tr('justNow')
      if (diff < 60000) return `${Math.floor(diff / 1000)} ${tr('secondsAgo')}`
      if (diff < 3600000) return `${Math.floor(diff / 60000)} ${tr('minutesAgo')}`
      if (diff < 86400000) return `${Math.floor(diff / 3600000)} ${tr('hoursAgo')}`
      return `${Math.floor(diff / 86400000)} ${tr('daysAgo')}`
    }
    // "还剩 21 天 4 小时" / "21d 4h left", for a deadline in the future.
    function futureText(ts, tr) {
      const diff = ts - Date.now()
      if (!Number.isFinite(diff)) return ''
      if (diff <= 0) return tr('periodEnded')
      const minutes = Math.max(1, Math.floor(diff / 60000))
      let body
      if (minutes < 60) {
        body = `${minutes}m`
      } else {
        const hours = Math.floor(minutes / 60)
        body = hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`
      }
      return `${tr('leftPrefix')} ${body}${tr('leftSuffix')}`.replace(/\s+/g, ' ').trim()
    }
    // One threshold pair for every gauge: amber at 70%, red at 90%. The bars,
    // the credit number and the capsule tint all read the same two numbers.
    const WARN_PERCENT = 70
    const DANGER_PERCENT = 90

    function toneVar(percent) {
      if (percent === null || percent === undefined) return 'var(--dsw-alias-brand-primary)'
      if (percent >= DANGER_PERCENT) return 'var(--dsw-alias-state-error-primary)'
      if (percent >= WARN_PERCENT) return 'var(--dsw-alias-state-warn-primary)'
      return 'var(--dsw-alias-brand-primary)'
    }

    /** Worst of credits / 5-hour / weekly, so the capsule shows the hottest gauge. */
    function severityFor(report) {
      if (!report) return null
      const windows = report.windows || {}
      const values = [
        report.credits && report.credits.percent,
        windows.fiveHour && windows.fiveHour.percent,
        windows.weekly && windows.weekly.percent,
      ].filter((value) => typeof value === 'number' && Number.isFinite(value))
      if (!values.length) return null
      const worst = Math.max(...values)
      if (worst >= DANGER_PERCENT) return 'danger'
      if (worst >= WARN_PERCENT) return 'warn'
      return 'ok'
    }

    const PLAN_OPTIONS = [
      ['', 'auto'],
      ['individual-go', 'Go'],
      ['individual-goat', 'GOAT'],
      ['individual-pro', 'Pro'],
      ['individual-pro-v1', 'Pro (v1)'],
      ['individual-max', 'Max'],
      ['individual-ultra', 'Ultra'],
      ['teams-pro', 'Teams Pro'],
      ['individual-provider', 'Provider'],
    ]

    function Icon({ size }) {
      const s = size || 15
      return h('img', {
        src: LOGO,
        width: s,
        height: s,
        alt: '',
        'aria-hidden': 'true',
        draggable: false,
        style: {
          display: 'block',
          flex: 'none',
          borderRadius: Math.max(3, Math.round(s * 0.24)),
          objectFit: 'contain',
        },
      })
    }

    /** Worst-of tone for a gauge, shared by fills and the big number. */
    function toneName(percent) {
      if (typeof percent !== 'number' || !Number.isFinite(percent)) return 'ok'
      if (percent >= DANGER_PERCENT) return 'danger'
      if (percent >= WARN_PERCENT) return 'warn'
      return 'ok'
    }

    /** Fill colour: warn is mixed into the track so it stays a muted amber. */    function fillColor(percent) {
      if (toneName(percent) === 'warn') {
        return 'color-mix(in srgb, var(--dsw-alias-state-warn-primary) 58%, var(--dsw-alias-bg-layer-2))'
      }
      return toneVar(percent)
    }

    // A small floor keeps sub-1% usage visible as a nub, but a true zero must
    // draw nothing: a stub at 0% reads as "a little used" and, in the compact
    // capsule where no percentage text exists to correct it, it is simply wrong.
    function fillWidth(percent, floor) {
      const value = typeof percent === 'number' && Number.isFinite(percent) ? percent : 0
      if (value <= 0) return '0%'
      return `${Math.max(floor, Math.min(100, value))}%`
    }

    // One bar carries two facts: the fill is usage, the tick is how much of the
    // cycle has already elapsed. Fill right of the tick = burning faster than
    // the clock, and the tick turns red to say so.
    function Bar({ percent, height, timePercent, timeTitle }) {
      const time = typeof timePercent === 'number' && Number.isFinite(timePercent) ? Math.min(100, Math.max(0, timePercent)) : null
      const ahead = time !== null && typeof percent === 'number' && percent - time > 1
      return h(
        'div',
        { className: 'dcq-bar', style: height ? { height } : undefined, title: time === null ? undefined : timeTitle },
        time === null ? null : h('div', { className: 'dcq-bar-elapsed', style: { width: `${time}%` } }),
        h('div', {
          className: 'dcq-bar-fill',
          'data-tone': toneName(percent),
          style: { width: fillWidth(percent, 2), background: fillColor(percent) },
        }),
        time === null
          ? null
          : h('span', {
              className: 'dcq-bar-time',
              'data-ahead': ahead ? '1' : '0',
              style: { left: `${time}%` },
              'aria-hidden': 'true',
            }),
      )
    }

    // Compact countdown for a window reset: "3h 12m 45s" or "2d 3h 12m",
    // dropping a leading zero unit ("59m 59s", "23h 59m").
    function countdownParts(ms, mode, now) {
      const total = Math.max(0, Math.floor((ms - (now || Date.now())) / 1000))
      const raw =
        mode === 'dhms'
          ? [Math.floor(total / 86400), 'd', Math.floor((total % 86400) / 3600), 'h', Math.floor((total % 3600) / 60), 'm']
          : [Math.floor((total % 86400) / 3600), 'h', Math.floor((total % 3600) / 60), 'm', total % 60, 's']
      const pairs = []
      for (let index = 0; index < raw.length; index += 2) pairs.push({ value: raw[index], unit: raw[index + 1] })
      while (pairs.length > 1 && pairs[0].value === 0) pairs.shift()
      return pairs
    }

    function Countdown({ ms, tr, mode, now }) {
      const pairs = countdownParts(ms, mode, now)
      const nodes = []
      if (tr('leftPrefix')) nodes.push(`${tr('leftPrefix')} `)
      pairs.forEach((pair, index) => {
        nodes.push(
          h('span', { key: `v${index}`, style: { fontWeight: 700, fontVariantNumeric: 'tabular-nums' } }, String(pair.value)),
        )
        nodes.push(`${pair.unit}${index === pairs.length - 1 ? '' : ' '}`)
      })
      if (tr('leftSuffix')) nodes.push(tr('leftSuffix'))
      return h(React.Fragment, null, nodes)
    }

    function Meter({ label, data, tr, compactMode, countdownMode, windowMs }) {
      const now = useNow(countdownMode === 'hms' ? 1000 : 30000)
      if (!data) return null
      const percent = data.percent || 0
      const timePercent =
        data.resetAt && windowMs ? Math.min(100, Math.max(0, ((now - (data.resetAt - windowMs)) / windowMs) * 100)) : null
      return h(
        'div',
        { style: { marginTop: compactMode ? 6 : 10 } },
        h(
          'div',
          { className: 'dcq-meta' },
          h('span', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, label),
          h('span', null, `${credits(data.used)} / ${credits(data.cap)} ${tr('creditsUnit')}`),
        ),
        h(Bar, {
          percent,
          height: compactMode ? 6 : 8,
          timePercent,
          timeTitle: timePercent === null ? undefined : `${tr('timeProgress')} ${Math.round(timePercent)}%`,
        }),
        h(
          'div',
          { className: 'dcq-meta', style: { fontSize: 10.5 } },
          h(
            'span',
            null,
            // A window that just rolled over can arrive without `resetAt`. Show
            // the label with a dash instead of dropping the whole line, which
            // reads as "this window has no data".
            data.resetAt ? `${tr('windowReset')} ${clock(data.resetAt)} · ` : `${tr('windowReset')} —`,
            data.resetAt ? h(Countdown, { ms: data.resetAt, tr, mode: countdownMode, now }) : '',
          ),
          h('span', { style: { color: data.exceeded ? 'var(--dsw-alias-state-error-primary)' : 'inherit' } }, `${Math.round(percent)}%`),
        ),
      )
    }

    // First-run prompt inside the popover. The old no-key state reused the
    // settings copy ("enter one below") but the popover had no field below it,
    // so a new user had no idea where to paste the key. The field lives here
    // now, with the settings page as the alternative.
    function KeyPrompt({ tr }) {
      useStore()
      const [draft, setDraft] = React.useState('')
      const message = store.keyMessage
      return h(
        'div',
        { className: 'dcq-keyprompt' },
        h('div', { className: 'dcq-keyprompt-title' }, tr('keyPromptTitle')),
        h('div', { className: 'dcq-note' }, tr('keyPromptHint')),
        h(
          'div',
          { className: 'dcq-keyline' },
          h('input', {
            className: 'dcq-input',
            type: 'password',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: tr('apiKeyPlaceholder'),
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && draft.trim()) saveKey(draft.trim()).then(() => setDraft(''))
            },
          }),
          h(
            'button',
            {
              className: 'dcq-btn dcq-btn-primary',
              type: 'button',
              disabled: !draft.trim(),
              onClick: () => saveKey(draft.trim()).then(() => setDraft('')),
            },
            tr('apiKeySave'),
          ),
        ),
        message
          ? h(
              'div',
              { className: 'dcq-note', style: { marginTop: 6 }, 'data-error': message.startsWith('error:') ? '1' : '0' },
              message === 'saved' ? tr('apiKeySaved') : `${tr('error')}: ${message.slice(6)}`,
            )
          : null,
        h('div', { className: 'dcq-note', style: { marginTop: 8 } }, tr('keyPromptWhere')),
      )
    }

    function ErrorState({ tr, error, onRetry }) {
      const noKey = error === 'NO_KEY'
      return h(
        'div',
        { className: 'dcq-state' },
        noKey ? h('div', null, tr('noKey')) : h('div', { className: 'dcq-err' }, `${tr('error')}: ${error}`),
        h('button', { className: 'dcq-btn', type: 'button', style: { marginTop: 10 }, onClick: onRetry }, tr('retry')),
      )
    }

    function sourceLabel(source, tr) {
      if (!source) return ''
      const text = String(source).toLowerCase()
      if (text.includes('file')) return tr('srcFile')
      if (text.includes('env')) return tr('srcEnv')
      if (text.includes('config')) return tr('srcConfig')
      if (text.includes('auth.json') || text.includes('cli')) return tr('srcCli')
      return source
    }

    function KeyCard({ tr }) {
      useStore()
      const [draft, setDraft] = React.useState('')
      const status = store.keyStatus
      const message = store.keyMessage
      const configured = status ? status.configured : null
      return h(
        'div',
        { className: 'dcq-card' },
        h(
          'div',
          { className: 'dcq-card-head' },
          h('div', { className: 'dcq-card-title' }, tr('apiKey')),
          h(
            'span',
            { className: 'dcq-meta' },
            configured === null
              ? ''
              : h('span', { style: { color: configured ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-warn-primary)' } }, configured ? tr('apiKeyConfigured') : tr('apiKeyMissing')),
          ),
        ),
        h(
          'div',
          { className: 'dcq-note' },
          status && status.source ? `${tr('apiKeySource')}: ${sourceLabel(status.source, tr)}` : '',
          status && status.writable ? ` · ${tr('apiKeyWritable')}` : status && status.configured ? ` · ${tr('apiKeyReadonly')}` : '',
        ),
        h(
          'div',
          { className: 'dcq-keyline' },
          h('input', {
            className: 'dcq-input',
            type: 'password',
            autoComplete: 'off',
            spellCheck: false,
            placeholder: tr('apiKeyPlaceholder'),
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter' && draft.trim()) {
                saveKey(draft.trim()).then(() => setDraft(''))
              }
            },
          }),
          h(
            'button',
            {
              className: 'dcq-btn dcq-btn-primary',
              type: 'button',
              disabled: !draft.trim(),
              onClick: () => saveKey(draft.trim()).then(() => setDraft('')),
            },
            tr('apiKeySave'),
          ),
          status && status.writable
            ? h('button', { className: 'dcq-btn', type: 'button', onClick: () => clearKey() }, tr('apiKeyClear'))
            : null,
        ),
        h('div', { className: 'dcq-note', style: { marginTop: 8 } }, tr('apiKeyHint')),
        message
          ? h(
              'div',
              { className: 'dcq-note', style: { marginTop: 6 }, 'data-error': message.startsWith('error:') ? '1' : '0' },
              message === 'saved' ? tr('apiKeySaved') : message === 'cleared' ? tr('apiKeyCleared') : `${tr('error')}: ${message.slice(6)}`,
            )
          : null,
      )
    }

    function PlanCard({ tr }) {
      useStore()
      const report = store.report
      const plan = report && report.plan
      return h(
        'div',
        { className: 'dcq-card' },
        h(
          'div',
          { className: 'dcq-card-head' },
          h('div', { className: 'dcq-card-title' }, tr('plan')),
          report && plan && plan.name ? h('span', { className: 'dcq-chip' }, plan.name) : null,
        ),
        h(
          'div',
          { className: 'dcq-row' },
          h('span', { className: 'dcq-row-label' }, tr('planTier')),
          h(
            'select',
            {
              className: 'dcq-input',
              style: { flex: '0 0 190px', padding: '5px 8px' },
              value: store.planOverride,
              disabled: store.planSaving,
              onChange: (event) => setPlanOverride(event.target.value),
            },
            PLAN_OPTIONS.map(([value, label]) =>
              h('option', { key: value || 'auto', value }, value === '' ? tr('planAuto') : label),
            ),
          ),
        ),
        plan && plan.credits
          ? h(
              'div',
              { className: 'dcq-meta', style: { marginTop: 8 } },
              h('span', null, `${tr('planCaps')} ${credits(plan.fiveHourCap)} / ${credits(plan.weeklyCap)} ${tr('creditsUnit')}`),
              h('span', null, plan.source === 'override' ? tr('planOverride') : tr('planAuto')),
            )
          : h('div', { className: 'dcq-meta', style: { marginTop: 8 } }, tr('planAuto')),
      )
    }

    function ReportCards({ tr, compact: small }) {
      useStore()
      const report = store.report
      if (!report) return null
      const credit = report.credits
      const windows = report.windows
      const summary = report.summary
      const now = Date.now()
      const periodPercent = (() => {
        if (!summary || !summary.periodStart || !summary.periodEnd) return null
        const start = Date.parse(summary.periodStart)
        const end = Date.parse(summary.periodEnd)
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
        return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100))
      })()
      const cards = []
      cards.push(
        h(
          'div',
          { className: 'dcq-card', key: 'credit' },
          h('div', { className: 'dcq-card-head' }, h('div', { className: 'dcq-card-title' }, tr('credit'))),
          h(
            'div',
            { className: 'dcq-bigline' },
            h('span', { className: 'dcq-big', style: { color: toneVar(credit && credit.percent) } }, credits(credit && credit.remaining)),
            credit && credit.total ? h('span', { className: 'dcq-big-unit' }, `/ ${credits(credit.total)} ${tr('creditsUnit')}`) : null,
          ),
          h(Bar, {
            percent: credit && credit.percent,
            timePercent: periodPercent,
            timeTitle: periodPercent === null ? undefined : `${tr('timeProgress')} ${Math.round(periodPercent)}%`,
          }),
          h(
            'div',
            { className: 'dcq-meta' },
            h('span', null, `${tr('usedOf')} ${credits(credit && credit.used)} / ${credits(credit && credit.total)} ${tr('creditsUnit')}`),
            h('span', null, credit && credit.percent !== null && credit.percent !== undefined ? `${credit.percent}%` : ''),
          ),
          summary && summary.periodEnd
            ? h(
                'div',
                { className: 'dcq-meta', style: { marginTop: 4 } },
                h(
                  'span',
                  null,
                  summary.periodStart
                    ? `${tr('periodRange')} ${shortDate(summary.periodStart)} – ${shortDate(summary.periodEnd)} · ${futureText(Date.parse(summary.periodEnd), tr)}`
                    : `${tr('renew')} ${shortDate(summary.periodEnd)} · ${futureText(Date.parse(summary.periodEnd), tr)}`,
                ),
              )
            : null,
          credit && (credit.purchased || credit.free)
            ? h(
                'div',
                { className: 'dcq-meta', style: { marginTop: 4 } },
                h('span', null, tr('extraCredits')),
                h('span', null, `${credits(credit.purchased || 0)} + ${credits(credit.free || 0)} ${tr('creditsUnit')}`),
              )
            : null,
        ),
      )
      cards.push(
        h(
          'div',
          { className: 'dcq-card', key: 'windows' },
          h('div', { className: 'dcq-card-head' }, h('div', { className: 'dcq-card-title' }, tr('windows'))),
          windows && windows.limited
            ? h(
                React.Fragment,
                null,
                h(Meter, { label: tr('fiveHour'), data: windows.fiveHour, tr, compactMode: small, countdownMode: 'hms', windowMs: 5 * 3600000 }),
                h(Meter, { label: tr('weekly'), data: windows.weekly, tr, compactMode: small, countdownMode: 'dhms', windowMs: 7 * 86400000 }),
              )
            : h('div', { className: 'dcq-note' }, tr('noWindows')),
        ),
      )
      if (summary) {
        cards.push(
          h(
            'div',
            { className: 'dcq-card', key: 'period' },
            h(
              'div',
              { className: 'dcq-card-head' },
              h('div', { className: 'dcq-card-title' }, tr('period')),
              h('span', { className: 'dcq-meta' }, tr('autoRefresh')),
            ),
            h(
              'div',
              { className: 'dcq-grid', style: small ? undefined : { gridTemplateColumns: 'repeat(4, minmax(0,1fr))' } },
              h('div', { className: 'dcq-stat' }, h('div', { className: 'dcq-stat-num' }, compact(summary.count)), h('div', { className: 'dcq-stat-lbl' }, tr('requests'))),
              h('div', { className: 'dcq-stat' }, h('div', { className: 'dcq-stat-num' }, summary.successRate !== null ? `${summary.successRate}%` : '—'), h('div', { className: 'dcq-stat-lbl' }, tr('success'))),
              h('div', { className: 'dcq-stat' }, h('div', { className: 'dcq-stat-num' }, money(summary.cost)), h('div', { className: 'dcq-stat-lbl' }, tr('cost'))),
              small
                ? null
                : h('div', { className: 'dcq-stat' }, h('div', { className: 'dcq-stat-num' }, compact(summary.tokens)), h('div', { className: 'dcq-stat-lbl' }, 'tokens')),
            ),
            h(
              'div',
              { className: 'dcq-row', style: { marginTop: 6 } },
              h('span', { className: 'dcq-row-label' }, tr('tokens')),
              h('span', { className: 'dcq-row-val' }, `${compact(summary.tokensIn)} / ${compact(summary.tokensOut)}`),
            ),
          ),
        )
      }
      return h(React.Fragment, null, cards)
    }
    // GitHub's octocat mark, inlined so the promo card needs no remote image.
    function GitHubMark({ size }) {
      const s = size || 16
      return h(
        'svg',
        { viewBox: '0 0 16 16', width: s, height: s, fill: 'currentColor', 'aria-hidden': 'true', style: { display: 'block', flex: 'none' } },
        h('path', {
          d: 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z',
        }),
      )
    }

    // One short line of copy plus a prominent button: the pattern open-source
    // plugins use to ask for a star without turning Settings into an ad.
    function StarCard({ tr }) {
      return h(
        'div',
        { className: 'dcq-star' },
        h(
          'span',
          { className: 'dcq-star-mark', 'aria-hidden': 'true' },
          h(
            'svg',
            { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'currentColor', style: { display: 'block' } },
            h('path', { d: 'M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9L12 2.6z' }),
          ),
        ),
        h(
          'div',
          { className: 'dcq-star-main' },
          h('div', { className: 'dcq-star-title' }, tr('starTitle')),
          h('div', { className: 'dcq-star-body' }, tr('starBody')),
        ),
        h(
          'a',
          { className: 'dcq-star-btn', href: REPO, target: '_blank', rel: 'noreferrer', title: REPO },
          h(GitHubMark, { size: 14 }),
          h('span', null, tr('starCta')),
        ),
      )
    }

    function LastUpdated({ tr, now, refreshing, onRefresh }) {
      return h(
        'span',
        { className: 'dcq-meta', style: { gap: 8 } },
        refreshing
          ? h('span', null, tr('refreshing'))
          : h('span', null, store.lastFetch ? `${tr('updated')} ${relative(store.lastFetch, tr, now)}` : ''),
        h('button', { className: 'dcq-btn', type: 'button', style: { padding: '3px 10px', fontSize: 11 }, onClick: onRefresh, disabled: refreshing }, tr('refresh')),
      )
    }

    function SettingsPage(props) {
      const tr = typeof props.t === 'function' ? props.t : fallbackT
      const now = useNow(10000)
      useStore()
      React.useEffect(() => {
        loadKeyStatus()
        loadReport(true)
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') loadReport(false)
        }, 60000)
        return () => clearInterval(timer)
      }, [])

      const report = store.report
      const hidden = store.widgetHidden
      const refreshMinutes = Math.round(store.refreshMs / 60000)

      // The floating-widget card sits right under the account card: the mini
      // capsule is a new, easy-to-miss option, so it goes above the numbers
      // instead of at the bottom of the page.
      const widgetCard = h(
        'div',
        { className: 'dcq-card' },
        h(
          'div',
          { className: 'dcq-card-head' },
          h('div', { className: 'dcq-card-title' }, tr('widget')),
          h('span', { className: 'dcq-new' }, tr('badgeNew')),
        ),
        h(
          'div',
          { className: 'dcq-row', style: { padding: '2px 0' } },
          h('span', { className: 'dcq-row-label' }, tr('widgetShow')),
          h(
            'button',
            {
              type: 'button',
              className: 'dcq-toggle',
              role: 'switch',
              'aria-checked': hidden ? 'false' : 'true',
              'aria-label': tr('widgetShow'),
              onClick: () => {
                const nextHidden = !store.widgetHidden
                store.set({ widgetHidden: nextHidden })
                writeLocal(HIDDEN_KEY, nextHidden)
              },
            },
            h('span', { className: 'dcq-toggle-thumb' }),
          ),
        ),
        hidden ? h('div', { className: 'dcq-note', style: { marginTop: 6 } }, tr('widgetHint')) : null,
        h(
          'div',
          { className: 'dcq-spot' },
          h(
            'div',
            { className: 'dcq-row', style: { padding: 0 } },
            h('span', { className: 'dcq-row-label', style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, tr('widgetMini')),
            h(
              'button',
              {
                type: 'button',
                className: 'dcq-toggle',
                role: 'switch',
                'data-mini-toggle': '1',
                'aria-checked': store.miniCapsule ? 'true' : 'false',
                'aria-label': tr('widgetMini'),
                onClick: () => {
                  const nextMini = !store.miniCapsule
                  store.set({ miniCapsule: nextMini })
                  writeLocal(MINI_KEY, nextMini)
                },
              },
              h('span', { className: 'dcq-toggle-thumb' }),
            ),
          ),
          h('div', { className: 'dcq-note', style: { marginTop: 6 } }, tr('widgetMiniHint')),
        ),
        h(
          'div',
          { style: { marginTop: 14, borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: 12 } },
          h(
            'div',
            { className: 'dcq-row', style: { padding: 0 } },
            h('span', { className: 'dcq-row-label' }, tr('widgetRefresh')),
            h('span', { className: 'dcq-meta dcq-range-value' }, `${refreshMinutes} ${tr('refreshUnit')}`),
          ),
          h('input', {
            type: 'range',
            className: 'dcq-range',
            min: 1,
            max: 10,
            step: 1,
            value: refreshMinutes,
            'aria-label': tr('widgetRefresh'),
            style: { '--dcq-fill': `${((refreshMinutes - 1) / 9) * 100}%` },
            onChange: (event) => {
              const next = clampRefresh(Number(event.target.value) * 60000)
              store.set({ refreshMs: next })
              writeLocal(REFRESH_KEY, next)
            },
          }),
          h(
            'div',
            { className: 'dcq-range-scale' },
            h('span', null, '1'),
            h('span', null, '10'),
          ),
          h('div', { className: 'dcq-note', style: { fontSize: 10.5, marginTop: 4 } }, tr('refreshHint')),
        ),
      )

      return h(
        'div',
        { className: 'dcq-page' },
        h(StarCard, { tr }),
        h(
          'div',
          { className: 'dcq-card' },
          h(
            'div',
            { className: 'dcq-card-head', style: { marginBottom: 4 } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { display: 'grid', placeItems: 'center', width: 30, height: 30 } }, h(Icon, { size: 24 })),
              h(
                'div',
                null,
                h('div', { style: { fontWeight: 700, fontSize: 14 } }, tr('title')),
                h('div', { className: 'dcq-meta', style: { justifyContent: 'flex-start', gap: 6 } },
                  report && report.account ? (report.account.userName ? `@${report.account.userName}` : '') : '',
                  report && report.plan && report.plan.name ? h('span', { className: 'dcq-chip' }, report.plan.name) : null,
                ),
              ),
            ),
            h(LastUpdated, { tr, now, refreshing: store.refreshing, onRefresh: () => loadReport(true) }),
          ),
        ),
        widgetCard,
        !report && store.loading
          ? h('div', { className: 'dcq-state' }, h('div', { className: 'dcq-spin' }), tr('loading'))
          : !report && store.error
            ? h('div', { className: 'dcq-card' }, h(ErrorState, { tr, error: store.error, onRetry: () => loadReport(true) }))
            : null,
        report
          ? h(
              React.Fragment,
              null,
              h(ReportCards, { tr }),
              h(PlanCard, { tr }),
              h(KeyCard, { tr }),
              store.error ? h('div', { className: 'dcq-card' }, h('div', { className: 'dcq-note dcq-err' }, `${tr('error')}: ${store.error}`)) : null,
              h(
                'div',
                { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 } },
                h('span', { className: 'dcq-meta' }, report.fetchedAt ? `${tr('updated')} ${relative(Date.parse(report.fetchedAt), tr, now)}` : ''),
                h('a', { className: 'dcq-link', href: STUDIO, target: '_blank', rel: 'noreferrer' }, tr('studio')),
              ),
            )
          : h('div', { className: 'dcq-card' }, h(KeyCard, { tr })),
      )
    }

    function FloatingWidget(props) {
      const tr = typeof props.t === 'function' ? props.t : fallbackT
      const now = useNow(30000)
      const mini = store.miniCapsule
      useStore()
      const [rect, setRect] = React.useState(null)
      const [dragging, setDragging] = React.useState(false)
      const capsule = React.useRef(null)
      const dragState = React.useRef(null)

      const geometry = () => {
        const el = capsule.current
        return { w: (el && el.offsetWidth) || 160, h: (el && el.offsetHeight) || 34 }
      }
      const clamp = (left, top) => {
        const { w, h } = geometry()
        const maxLeft = Math.max(0, window.innerWidth - w)
        const maxTop = Math.max(8, window.innerHeight - h)
        return { left: Math.min(Math.max(0, left), maxLeft), top: Math.min(Math.max(8, top), maxTop) }
      }
      // Flush position for an edge: left/right keep the vertical spot, bottom
      // keeps the horizontal one. Only left, right and bottom can dock.
      const toEdge = (edge, pos) => {
        const { w, h } = geometry()
        const top = Math.min(Math.max(8, pos.top), Math.max(8, window.innerHeight - h))
        const left = Math.min(Math.max(0, pos.left), Math.max(0, window.innerWidth - w))
        if (edge === 'left') return { left: 0, top }
        if (edge === 'right') return { left: Math.max(0, window.innerWidth - w), top }
        if (edge === 'bottom') return { left, top: Math.max(8, window.innerHeight - h) }
        return { left, top }
      }
      const edgeFor = (pos) => {
        const { w, h } = geometry()
        if (pos.left <= EDGE_SNAP) return 'left'
        if (pos.left >= window.innerWidth - w - EDGE_SNAP) return 'right'
        if (pos.top >= window.innerHeight - h - EDGE_SNAP) return 'bottom'
        return null
      }

      // Hide / reveal bookkeeping. One timer decides when a docked pill slips
      // back out of sight; hovering cancels it, popover or drag holds it open.
      const hideTimer = React.useRef(null)
      const hovered = React.useRef(false)
      const clearHideTimer = () => {
        if (hideTimer.current) {
          clearTimeout(hideTimer.current)
          hideTimer.current = null
        }
      }
      const scheduleHide = (delay) => {
        clearHideTimer()
        hideTimer.current = setTimeout(() => {
          hideTimer.current = null
          if (store.dockEdge && !store.popoverOpen && !dragState.current) store.set({ edgeHidden: true })
        }, delay)
      }
      React.useEffect(() => () => clearHideTimer(), [])

      // Opening the popover keeps the pill out; closing it starts the leave
      // countdown again unless the pointer is still on the pill.
      const popoverWasOpen = React.useRef(store.popoverOpen)
      React.useEffect(() => {
        const open = store.popoverOpen
        if (open) {
          clearHideTimer()
          if (store.edgeHidden) store.set({ edgeHidden: false })
        } else if (popoverWasOpen.current && store.dockEdge && !hovered.current) {
          scheduleHide(HIDE_AFTER_LEAVE)
        }
        popoverWasOpen.current = open
      })

      // Restore the saved position (re-pinned to its edge if it was docked),
      // or start above the sidebar footer.
      React.useEffect(() => {
        const saved = store.position
        let pos = saved ? clamp(saved.left, saved.top) : clamp(window.innerWidth - 240, window.innerHeight - 110)
        if (store.dockEdge) pos = toEdge(store.dockEdge, pos)
        store.set({ position: pos })
        const onResize = () => {
          const edge = store.dockEdge
          const cur = store.position
          store.set({ position: edge ? toEdge(edge, cur) : clamp(cur.left, cur.top) })
        }
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
      }, [])

      // A docked pill must stay flush with its edge when its own size changes
      // (mini <-> normal, or a taller/shorter body). Without this the old
      // anchor left the larger pill hanging past the edge, and once tucked
      // away its 10px sliver could land completely outside the window.
      const pinToEdge = () => {
        const edge = store.dockEdge
        if (!edge) return
        const cur = store.position
        const pos = toEdge(edge, cur)
        if (pos.left !== cur.left || pos.top !== cur.top) store.set({ position: pos })
        writeLocal(POS_KEY, pos)
      }
      React.useEffect(() => {
        const el = capsule.current
        if (!el || typeof ResizeObserver !== 'function') return undefined
        const observer = new ResizeObserver(() => pinToEdge())
        observer.observe(el)
        return () => observer.disconnect()
      }, [])
      React.useEffect(() => {
        pinToEdge()
      }, [mini])

      React.useEffect(() => {
        // First paint must not wait for the beat: load immediately, and refresh
        // when the page comes back to the foreground. The interval itself is
        // user-configurable in Settings (default 5 minutes).
        if (!store.report && !store.loading) loadReport(false)
        const onVisible = () => {
          if (document.visibilityState === 'visible') loadReport(false)
        }
        document.addEventListener('visibilitychange', onVisible)
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') loadReport(false)
        }, store.refreshMs)
        return () => {
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [store.refreshMs])

      React.useEffect(() => {
        if (!store.popoverOpen) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') closePopover()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [store.popoverOpen])

      const onPointerDown = (event) => {
        if (event.button !== 0) return
        clearHideTimer()
        if (store.edgeHidden) store.set({ edgeHidden: false })
        const start = { x: event.clientX, y: event.clientY, left: store.position.left, top: store.position.top }
        dragState.current = { start, moved: false }
        setDragging(true)
        event.currentTarget.setPointerCapture?.(event.pointerId)
      }
      const onPointerMove = (event) => {
        const state = dragState.current
        if (!state) return
        const dx = event.clientX - state.start.x
        const dy = event.clientY - state.start.y
        if (!state.moved && Math.abs(dx) + Math.abs(dy) < 4) return
        state.moved = true
        const pos = clamp(state.start.left + dx, state.start.top + dy)
        store.set({ position: pos })
      }
      const onPointerUp = (event) => {
        const state = dragState.current
        dragState.current = null
        setDragging(false)
        event.currentTarget.releasePointerCapture?.(event.pointerId)
        if (state && state.moved) {
          const edge = edgeFor(store.position)
          const finalPos = edge ? toEdge(edge, store.position) : store.position
          store.set({ position: finalPos, dockEdge: edge, edgeHidden: false })
          writeLocal(POS_KEY, finalPos)
          writeLocal(DOCK_KEY, edge || '')
          // After a drop the pill still tucks itself away even though the
          // pointer is resting on it; hover it again to bring it back.
          if (edge) scheduleHide(HIDE_AFTER_DROP)
        } else {
          togglePopover()
        }
      }
      const onPointerEnter = () => {
        hovered.current = true
        clearHideTimer()
        if (store.dockEdge && store.edgeHidden) store.set({ edgeHidden: false })
      }
      const onPointerLeave = () => {
        hovered.current = false
        if (store.dockEdge && !store.popoverOpen && !dragState.current) scheduleHide(HIDE_AFTER_LEAVE)
      }

      if (store.widgetHidden) return null
      const position = store.position
      if (!position) return null

      const report = store.report
      const severity = severityFor(report)
      const windows = report && report.windows
      const five = windows && windows.fiveHour
      const week = windows && windows.weekly
      const credit = report && report.credits
      const timePct = (win, windowMs) =>
        win && win.resetAt ? Math.min(100, Math.max(0, ((now - (win.resetAt - windowMs)) / windowMs) * 100)) : null
      const fiveTime = timePct(five, 5 * 3600000)
      const weekTime = timePct(week, 7 * 86400000)

      // Compact mode: the two window bars and nothing else. No label on the
      // left, no percentage on the right — it is meant to be read at a glance,
      // and the popover carries the numbers. Nothing rotates any more: both
      // bars are always on screen, so a swap would only be visual noise.
      const miniBar = (key, win, time) =>
        h(
          'span',
          { key, className: 'dcq-float-row' },
          h(
            'span',
            { className: 'dcq-float-track' },
            h('span', {
              className: 'dcq-float-fill',
              'data-tone': toneName(win.percent),
              style: {
                width: fillWidth(win.percent, 3),
                background: fillColor(win.percent),
              },
            }),
            time === null || time === undefined
              ? null
              : h('span', {
                  className: 'dcq-float-time',
                  'data-ahead': (win.percent || 0) - time > 1 ? '1' : '0',
                  style: { left: `${time}%` },
                }),
          ),
        )
      const miniRows = []
      if (five) miniRows.push(miniBar('5h', five, fiveTime))
      if (week) miniRows.push(miniBar('W', week, weekTime))
      // Nothing to draw yet (first load, or a plan without windows): keep the
      // shape of the pill instead of collapsing it into an empty box.
      if (!miniRows.length) {
        miniRows.push(
          store.error
            ? h(
                'span',
                { key: 'error', className: 'dcq-float-row' },
                h('span', { className: 'dcq-float-credit dcq-float-err' }, tr('shortError')),
              )
            : h('span', { key: 'skeleton', className: 'dcq-float-row' }, h('span', { className: 'dcq-float-track dcq-skel' })),
        )
      }

      // The popover is placed above or below the pill, never over it. Below is
      // preferred when there is room. Flipping below must anchor by `top`: the
      // old code guessed a fixed height (420px) from the bottom and a taller
      // panel grew upward right over the capsule.
      const popPos = (() => {
        if (!store.popoverOpen || !capsule.current) return null
        const box = capsule.current.getBoundingClientRect()
        const width = 320
        const edge = 8
        const gap = 8
        let left = box.left
        if (left + width > window.innerWidth - edge) left = window.innerWidth - width - edge
        left = Math.max(edge, left)
        const below = window.innerHeight - box.bottom - gap - edge
        const above = box.top - gap - edge
        const placeBelow = below >= 240 || below >= above
        const maxHeight = Math.max(120, Math.round(Math.min(540, placeBelow ? below : above)))
        return placeBelow
          ? { left, top: box.bottom + gap, maxHeight }
          : { left, bottom: window.innerHeight - box.top + gap, maxHeight }
      })()

      const tree = h(
        React.Fragment,
        null,
        h(
          'div',
          {
            ref: capsule,
            className: 'dcq-float',
            style: { left: position.left, top: position.top },
            role: 'button',
            tabIndex: 0,
            'aria-label': tr('button'),
            title: tr('drag'),
            'data-dragging': dragging ? '1' : '0',
            'data-severity': severity,
            'data-mini': mini ? '1' : '0',
            'data-edge': store.dockEdge || 'none',
            'data-edge-hidden': store.edgeHidden ? '1' : '0',
            onPointerEnter,
            onPointerLeave,
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                togglePopover()
              }
            },
          },
          h('span', { className: 'dcq-float-mark' }, h(Icon, { size: mini ? 20 : 26 })),
          h(
            'span',
            { className: 'dcq-float-bars' },
            mini ? miniRows : null,
            !mini && five
              ? h(
                  'span',
                  { className: 'dcq-float-row' },
                  h('span', { className: 'dcq-float-tag' }, '5h'),
                  h(
                    'span',
                    { className: 'dcq-float-track' },
                    h('span', { className: 'dcq-float-fill', 'data-tone': toneName(five.percent), style: { width: fillWidth(five.percent, 3), background: fillColor(five.percent) } }),
                    fiveTime === null ? null : h('span', { className: 'dcq-float-time', 'data-ahead': (five.percent || 0) - fiveTime > 1 ? '1' : '0', style: { left: `${fiveTime}%` } }),
                  ),
                  h('span', { className: 'dcq-float-pct' }, `${Math.round(five.percent || 0)}%`),
                )
              : null,
            !mini && week
              ? h(
                  'span',
                  { className: 'dcq-float-row' },
                  h('span', { className: 'dcq-float-tag' }, 'W'),
                  h(
                    'span',
                    { className: 'dcq-float-track' },
                    h('span', { className: 'dcq-float-fill', 'data-tone': toneName(week.percent), style: { width: fillWidth(week.percent, 3), background: fillColor(week.percent) } }),
                    weekTime === null ? null : h('span', { className: 'dcq-float-time', 'data-ahead': (week.percent || 0) - weekTime > 1 ? '1' : '0', style: { left: `${weekTime}%` } }),
                  ),
                  h('span', { className: 'dcq-float-pct' }, `${Math.round(week.percent || 0)}%`),
                )
              : null,
            !mini && !five && !week && credit
              ? h(
                  'span',
                  { className: 'dcq-float-row' },
                  h('span', { className: 'dcq-float-credit' }, `${credits(credit.remaining)} / ${credits(credit.total)}`),
                )
              : null,
            !mini && !five && !week && !credit
              ? store.error
                ? h(
                    'span',
                    { className: 'dcq-float-row' },
                    h('span', { className: 'dcq-float-tag' }, '!'),
                    h('span', { className: 'dcq-float-credit dcq-float-err' }, tr('shortError')),
                  )
                : [
                    h(
                      'span',
                      { className: 'dcq-float-row', key: 'placeholder-5h' },
                      h('span', { className: 'dcq-float-tag' }, '5h'),
                      h('span', { className: 'dcq-float-track dcq-skel' }),
                      h('span', { className: 'dcq-float-pct' }, '—'),
                    ),
                    h(
                      'span',
                      { className: 'dcq-float-row', key: 'placeholder-w' },
                      h('span', { className: 'dcq-float-tag' }, 'W'),
                      h('span', { className: 'dcq-float-track dcq-skel' }),
                      h('span', { className: 'dcq-float-pct' }, '—'),
                    ),
                  ]
              : null,
          ),
          // The severity dot rides along in compact mode too, so the pill still
          // warns at 70% / 90% without labels.
          h('span', { className: 'dcq-float-dot', 'data-loading': store.refreshing || store.loading ? '1' : '0' }),
        ),
        store.popoverOpen && popPos
          ? h(
              React.Fragment,
              null,
              h('div', { style: { position: 'fixed', inset: 0, zIndex: Z_BACKDROP }, onClick: closePopover, 'aria-hidden': 'true' }),
              h(
                'div',
                { className: 'dcq-pop', style: { left: popPos.left, ...(popPos.top !== undefined ? { top: popPos.top } : { bottom: popPos.bottom }), maxHeight: popPos.maxHeight }, role: 'dialog', 'aria-label': tr('title') },
                h(
                  'div',
                  { className: 'dcq-pop-head' },
                  h('span', { style: { display: 'grid', placeItems: 'center', width: 30, height: 30 } }, h(Icon, { size: 28 })),
                  h(
                    'div',
                    { style: { minWidth: 0 } },
                    h('div', { className: 'dcq-pop-title' }, tr('title')),
                    h('div', { className: 'dcq-pop-sub' }, report && report.account ? (report.account.userName ? `@${report.account.userName}` : '') : ''),
                  ),
                  h('span', { className: 'dcq-pop-spacer' }),
                  h('button', { className: 'dcq-icon-btn', type: 'button', title: tr('refresh'), 'aria-label': tr('refresh'), onClick: () => loadReport(true) }, '⟳'),
                  h('button', { className: 'dcq-icon-btn', type: 'button', title: tr('close'), 'aria-label': tr('close'), onClick: closePopover }, '✕'),
                ),
                !report && store.loading
                  ? h('div', { className: 'dcq-state' }, h('div', { className: 'dcq-spin' }), tr('loading'))
                  : !report && store.error === 'NO_KEY'
                    ? h(KeyPrompt, { tr })
                    : !report && store.error
                      ? h(ErrorState, { tr, error: store.error, onRetry: () => loadReport(true) })
                      : h(ReportCards, { tr, compact: true }),
                // One-line pointer to the mini capsule. It retires itself once
                // mini mode is on, and the user can dismiss it for good.
                store.miniCapsule || store.miniTipDismissed
                  ? null
                  : h(
                      'div',
                      { className: 'dcq-tip' },
                      h('span', { className: 'dcq-new' }, tr('badgeNew')),
                      h('span', { className: 'dcq-tip-text' }, tr('miniTip')),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'dcq-tip-close',
                          title: tr('close'),
                          'aria-label': tr('close'),
                          onClick: () => {
                            store.set({ miniTipDismissed: true })
                            writeLocal(TIP_KEY, true)
                          },
                        },
                        '✕',
                      ),
                    ),
                h(
                  'div',
                  { className: 'dcq-pop-foot' },
                  h('span', null, store.refreshing ? tr('refreshing') : store.lastFetch ? `${tr('updated')} ${relative(store.lastFetch, tr, now)}` : ''),
                  h('a', { className: 'dcq-link', href: STUDIO, target: '_blank', rel: 'noreferrer' }, tr('studio')),
                ),
              ),
            )
          : null,
      )
      // `document.body` exists in the real client; the paint stub may not have
      // one, in which case the tree renders inline (and the smoke test's portal
      // assertion is skipped) instead of crashing.
      const host = typeof document !== 'undefined' && document.body ? document.body : null
      return host && ReactDOM ? ReactDOM.createPortal(tree, host) : tree
    }

    // Visible, copyable boot diagnostics: a failing step must not take the whole
    // client entry down (the boot audit would show only "failed" with no cause).
    function bootFailure(step, error) {
      const detail = (error && (error.stack || error.message)) || String(error)
      try {
        console.error('[commandcode-quota] apply failed at ' + step + '\n' + detail)
      } catch {
        /* no console */
      }
      try {
        if (typeof document === 'undefined' || !document.body) return
        let box = document.getElementById('dcq-boot-error')
        if (!box) {
          box = document.createElement('pre')
          box.id = 'dcq-boot-error'
          box.style.cssText =
            'position:fixed;z-index:2147483647;left:10px;bottom:10px;max-width:72vw;max-height:42vh;overflow:auto;margin:0;padding:10px 12px;' +
            'border:1px solid #f2555a;border-radius:10px;background:#2b0f10;color:#ffd9dc;font:11px/1.5 ui-monospace,Consolas,monospace;white-space:pre-wrap'
          document.body.appendChild(box)
        }
        box.textContent += '[commandcode-quota] ' + step + ': ' + detail + '\n'
      } catch {
        /* no DOM */
      }
    }

    return {
      // Client services must be declared: Cordis throws on an undeclared
      // `ctx.<service>` read ("cannot get property ... without inject").
      inject: ['slots', 'locale'],
      apply(ctx) {
        const step = (label, run) => {
          try {
            run()
            return true
          } catch (error) {
            bootFailure(label, error)
            return false
          }
        }

        let translate = fallbackT
        let localeBound = false
        step('locale', () => {
          if (!ctx.locale || typeof ctx.locale.register !== 'function') return
          ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'commandcode-quota: dictionaries')
          if (typeof ctx.locale.bind === 'function') {
            translate = ctx.locale.bind(NS)
            localeBound = true
          }
        })

        step('styles', () => {
          ctx.effect(() => {
            if (document.getElementById(STYLE_ID)) return undefined
            const style = document.createElement('style')
            style.id = STYLE_ID
            style.textContent = CSS
            document.head.appendChild(style)
            return () => style.remove()
          }, 'commandcode-quota: styles')
        })

        const base = { order: 30, ...(localeBound ? { locale: NS } : {}), inject: () => ({ t: translate }) }

        step('settings.section', () => {
          ctx.slots.inject('settings.section', () =>
            ctx.slots.register({ name: 'settings.section', id: 'commandcode-quota', label: () => translate('button'), ...base }, SettingsPage),
          )
        })

        step('settings.section.icon', () => {
          ctx.slots.inject('settings.section.icon', () =>
            ctx.slots.register({ name: 'settings.section.icon', id: 'commandcode-quota' }, (props) =>
              h(Icon, { size: (props && props.size) || 16 }),
            ),
          )
        })

        step('shell.overlay', () => {
          ctx.slots.inject('shell.overlay', () =>
            ctx.slots.register(
              { name: 'shell.overlay', id: 'commandcode-quota-float', order: 30, ...(localeBound ? { locale: NS } : {}), inject: () => ({ t: translate }) },
              FloatingWidget,
            ),
          )
        })
      },
    }
  },
})
