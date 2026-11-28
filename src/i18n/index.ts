import type { LanguageCode } from '@/types/cfsm'

const messages = {
  zh: {
    common: {
      dashboard: '监控总览',
      searchPlaceholder: '搜索节点名称、地区、标签、OS...',
      all: '全部',
      grid: '卡片',
      table: '表格',
      online: '在线',
      offline: '离线',
      partial: '部分在线',
      admin: '管理后台',
      back: '返回总览',
      loading: '加载中...',
      retry: '重试',
      empty: '暂无匹配的服务器节点',
      servers: '台服务器',
      timeout: '超时',
      free: '免费',
      autoRenew: '自动续费',
      expired: '已到期',
      daysLeft: '天剩余',
      save: '保存配置到服务端',
      saving: '正在保存...',
      saved: '已保存至服务端',
      saveFailed: '保存失败（需管理员登录）',
      loginRequiredSave: '访客预览仅保存在本地，登录后可同步至服务端'
    },
    status: {
      currentTime: '当前时间',
      currentOnline: '当前在线',
      region: '地区分布',
      trafficOverview: '本月流量总览',
      networkSpeed: '实时网络速率',
      activeRegions: '活跃国家 / 地区',
      upload: '上行',
      download: '下行'
    },
    map: {
      title: '全球节点分布',
      fullyOnline: '全部在线',
      partiallyOnline: '部分在线',
      fullyOffline: '全部离线',
      activeCountries: '个活跃国家 / 地区',
      clickToFilter: '点击地区可筛选节点（再次点击取消）'
    },
    card: {
      cpu: 'CPU',
      ram: '内存',
      disk: '磁盘',
      swap: 'Swap',
      netSpeed: '实时速率',
      traffic: '本月流量',
      pingStats: '三网延迟窗口 (2h)',
      latency: '延迟',
      loss: '丢包',
      uptime: '在线时长',
      cores: '核',
      unlimited: '无限制'
    },
    detail: {
      hardware: '硬件配置',
      system: '系统信息',
      network: '网络与连接',
      storage: '存储与流量',
      cpuModel: '处理器',
      loadAvg: '系统负载',
      os: '操作系统',
      kernel: '内核版本',
      arch: '系统架构',
      processes: '运行进程',
      connections: 'TCP / UDP',
      historyRange: '历史区间',
      loginForLongRange: '登录后可查看 >24 小时历史',
      cpuRamChart: 'CPU & 内存历史曲线',
      netChart: '网络吞吐量历史 (RX / TX)',
      pingLossChart: '线路延迟与丢包历史',
      allLines: '全部线路',
      diskIo: '磁盘 IO',
      gpuLoad: 'GPU 负载',
      noDiskIo: '该节点当前无有效磁盘 IO 上报'
    },
    theme: {
      title: '主题外观定制',
      colorTheme: '配色方案',
      cardLayout: '卡片布局',
      cardDesign: '延迟样式',
      graphDesign: '资源图表',
      statusDesign: '速率卡片',
      statusCards: '顶部状态卡片开关',
      defaultView: '默认视图',
      showRamDiskTotal: '显示内存/磁盘总量',
      backgroundAndBlur: '背景与磨砂设置',
      backgroundImageUrl: '自定义背景图 URL（留空跟随站点后台）',
      cardBlur: '卡片毛玻璃效果',
      glassType: '材质风格',
      soft: '柔和半透明',
      glass: '液态毛玻璃',
      cardOpacity: '卡片透明度'
    },
    calc: {
      title: '剩余价值计算器',
      subtitle: '基于节点计费周期、到期时间与实时参考汇率估算',
      currency: '结算币种',
      refreshRates: '刷新汇率',
      totalRemaining: '估算总剩余价值',
      totalValue: '周期面值合计',
      monthlyCost: '折合月支出',
      included: '已纳入',
      skipped: '跳过',
      expired: '已过期',
      node: '节点',
      price: '费用',
      expire: '到期',
      remaining: '剩余价值'
    },
    auth: {
      privateTitle: '私有监控站点',
      privateDesc: '当前站点未开启公开访问，请先前往管理后台登录后返回查看。',
      goToLogin: '前往后台登录',
      turnstileTitle: '人机安全验证',
      turnstileDesc: '请完成下方 Cloudflare Turnstile 验证以加载监控数据。',
      wsTimeoutTitle: '实时连接已超时暂停',
      wsTimeoutDesc: '已达到站点配置的前端实时订阅时长上限，为节省服务端资源已自动断开。是否继续实时推送？',
      continueLive: '继续实时推送',
      stayStatic: '保持静态展示'
    },
    footer: {
      desc: '基于 CF-Server-Monitor 公开 API 与 WebSocket 构建的现代监控主题',
      credit: '视觉灵感与地图交互移植自 komari-next (MIT)',
      newVersion: '发现新版本'
    }
  },
  en: {
    common: {
      dashboard: 'Dashboard',
      searchPlaceholder: 'Search nodes by name, region, tag, OS...',
      all: 'All',
      grid: 'Grid',
      table: 'Table',
      online: 'Online',
      offline: 'Offline',
      partial: 'Partially online',
      admin: 'Admin',
      back: 'Back to Dashboard',
      loading: 'Loading...',
      retry: 'Retry',
      empty: 'No matching servers found',
      servers: 'servers',
      timeout: 'Timeout',
      free: 'Free',
      autoRenew: 'Auto-renew',
      expired: 'Expired',
      daysLeft: 'd left',
      save: 'Save to Server',
      saving: 'Saving...',
      saved: 'Saved to Server',
      saveFailed: 'Save failed (Admin login required)',
      loginRequiredSave: 'Preview saved locally; log in via Admin to sync to server'
    },
    status: {
      currentTime: 'Current Time',
      currentOnline: 'Current Online',
      region: 'Regions',
      trafficOverview: 'Monthly Traffic',
      networkSpeed: 'Network Speed',
      activeRegions: 'Active Countries / Regions',
      upload: 'Up',
      download: 'Down'
    },
    map: {
      title: 'Global Distribution',
      fullyOnline: 'Fully online',
      partiallyOnline: 'Partially online',
      fullyOffline: 'Fully offline',
      activeCountries: 'active countries / regions',
      clickToFilter: 'Click a country to filter nodes (click again to clear)'
    },
    card: {
      cpu: 'CPU',
      ram: 'RAM',
      disk: 'Disk',
      swap: 'Swap',
      netSpeed: 'Net Spd',
      traffic: 'Traffic',
      pingStats: 'Latency Window (2h)',
      latency: 'Latency',
      loss: 'Loss',
      uptime: 'Uptime',
      cores: 'Cores',
      unlimited: 'Unlimited'
    },
    detail: {
      hardware: 'Hardware',
      system: 'System',
      network: 'Network',
      storage: 'Storage & Quota',
      cpuModel: 'Processor',
      loadAvg: 'Load Avg',
      os: 'OS',
      kernel: 'Kernel',
      arch: 'Arch',
      processes: 'Processes',
      connections: 'TCP / UDP',
      historyRange: 'Time Range',
      loginForLongRange: 'Log in to query >24h history',
      cpuRamChart: 'CPU & Memory History',
      netChart: 'Network Throughput (RX / TX)',
      pingLossChart: 'Carrier Latency & Packet Loss',
      allLines: 'All Carriers',
      diskIo: 'Disk IO',
      gpuLoad: 'GPU Utilization',
      noDiskIo: 'No valid Disk IO reported for this node'
    },
    theme: {
      title: 'Theme Customization',
      colorTheme: 'Color Theme',
      cardLayout: 'Card Layout',
      cardDesign: 'Ping Display',
      graphDesign: 'Graph Design',
      statusDesign: 'Speed Card',
      statusCards: 'Status Cards',
      defaultView: 'Default View',
      showRamDiskTotal: 'Show RAM / Disk Totals',
      backgroundAndBlur: 'Background & Blur',
      backgroundImageUrl: 'Custom Background URL (blank = site default)',
      cardBlur: 'Card Frosted Blur',
      glassType: 'Blur Style',
      soft: 'Soft',
      glass: 'Liquid Glass',
      cardOpacity: 'Card Opacity'
    },
    calc: {
      title: 'Remaining Value Calculator',
      subtitle: 'Estimated from billing cycle, expiry date, and live FX rates',
      currency: 'Currency',
      refreshRates: 'Refresh Rates',
      totalRemaining: 'Total Remaining Value',
      totalValue: 'Cycle Value Sum',
      monthlyCost: 'Monthly Cost',
      included: 'Included',
      skipped: 'Skipped',
      expired: 'Expired',
      node: 'Node',
      price: 'Price',
      expire: 'Expires',
      remaining: 'Remaining'
    },
    auth: {
      privateTitle: 'Private Monitoring Site',
      privateDesc: 'Public access is disabled. Please sign in through the Admin panel first.',
      goToLogin: 'Go to Admin Login',
      turnstileTitle: 'Security Verification',
      turnstileDesc: 'Please complete the Cloudflare Turnstile check to view monitoring data.',
      wsTimeoutTitle: 'Live Stream Paused',
      wsTimeoutDesc: 'The live WebSocket session reached the configured timeout limit to conserve quota. Continue live updates?',
      continueLive: 'Continue Live Updates',
      stayStatic: 'Stay Static'
    },
    footer: {
      desc: 'Modern monitoring theme powered by CF-Server-Monitor public API & WebSocket',
      credit: 'Visual design & map inspired by komari-next (MIT)',
      newVersion: 'New version'
    }
  }
} as const

export type TranslationDict = typeof messages.zh

export function detectLanguage(defaultLanguage?: string): LanguageCode {
  if (defaultLanguage === 'zh' || defaultLanguage === 'zh-CN' || defaultLanguage === 'zh-TW') return 'zh'
  if (defaultLanguage === 'en') return 'en'
  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase()
    return lang.startsWith('zh') ? 'zh' : 'en'
  }
  return 'zh'
}

export function getMessages(lang: LanguageCode): TranslationDict {
  return (messages[lang] ?? messages.zh) as TranslationDict
}
